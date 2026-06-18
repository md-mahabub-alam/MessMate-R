const ExpenseRequest = require("../models/expenseRequest");
const Mess = require("../models/mess");
const User = require("../models/user");

// ====================================================================
// Recalculation Helpers (replicated from messController.js)
// ====================================================================

const getMonthRange = (dateInput = new Date()) => {
    const baseDate = new Date(dateInput);
    const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
    const end = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 1);
    return { start, end };
};

const sumCurrentMonthAmount = (entries, amountKey, monthDate = new Date()) => {
    const { start, end } = getMonthRange(monthDate);
    return (entries || []).reduce((sum, entry) => {
        const entryDate = new Date(entry?.date);
        if (Number.isNaN(entryDate.getTime())) return sum;
        if (entryDate >= start && entryDate < end) {
            return sum + (Number(entry?.[amountKey]) || 0);
        }
        return sum;
    }, 0);
};

const parseDateKey = (dateKey) => {
    if (!dateKey || typeof dateKey !== "string") return null;
    const m = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    const dt = new Date(y, mo, d);
    if (Number.isNaN(dt.getTime())) return null;
    return dt;
};

const sumMemberMealLogsInMonth = (logs, monthDate = new Date()) => {
    const { start, end } = getMonthRange(monthDate);
    return (logs || []).reduce((sum, log) => {
        const dt = parseDateKey(log?.dateKey);
        if (!dt || dt < start || dt >= end) return sum;
        return (
            sum +
            (Number(log.breakfast) || 0) +
            (Number(log.lunch) || 0) +
            (Number(log.dinner) || 0)
        );
    }, 0);
};

const computeCurrentMonthMeal = (mess, monthDate = new Date()) => {
    const fromLogs = sumMemberMealLogsInMonth(mess.member_meal_logs, monthDate);
    if (fromLogs > 0) return fromLogs;
    return sumCurrentMonthAmount(mess.meal_entries, "totalMeal", monthDate) || (Number(mess.currentMonthMeal) || 0);
};

const recalcMessTotals = (mess, monthDate = new Date()) => {
    const monthlyUtilitiesTotal = sumCurrentMonthAmount(mess.monthly_utilities, "amount", monthDate);
    const dailyExpensesTotal = sumCurrentMonthAmount(mess.daily_expenses, "amount", monthDate);
    const currentMonthExpense = monthlyUtilitiesTotal + dailyExpensesTotal;
    const currentMonthMeal = computeCurrentMonthMeal(mess, monthDate);
    mess.currentMonthExpense = currentMonthExpense;
    mess.currentMonthMeal = currentMonthMeal;
    mess.avgMealRate = currentMonthMeal > 0 ? currentMonthExpense / currentMonthMeal : 0;
    return { monthlyUtilitiesTotal, dailyExpensesTotal, currentMonthExpense, currentMonthMeal };
};

// ====================================================================
// Controller Handlers
// ====================================================================

// 1. Submit a new expense request (by member)
exports.createExpenseRequest = async (req, res) => {
    try {
        const authUserId = req.user?.id;
        const { expenseType, name, amount, date } = req.body;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authentication required." });
        }

        if (!expenseType || !["daily_expense", "monthly_utility"].includes(expenseType)) {
            return res.status(400).json({ success: false, message: "Invalid or missing expense type." });
        }

        const nameTrim = typeof name === "string" ? name.trim() : "";
        if (!nameTrim) {
            return res.status(400).json({ success: false, message: "Expense name/item is required." });
        }

        const amtNum = Number(amount);
        if (Number.isNaN(amtNum) || amtNum <= 0) {
            return res.status(400).json({ success: false, message: "Expense amount must be a positive number." });
        }

        const user = await User.findById(authUserId);
        if (!user || !user.messId) {
            return res.status(403).json({ success: false, message: "You must belong to a mess to submit expenses." });
        }

        const mess = await Mess.findById(user.messId);
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found." });
        }

        const entryDate = date ? new Date(date) : new Date();
        if (Number.isNaN(entryDate.getTime())) {
            return res.status(400).json({ success: false, message: "Invalid date provided." });
        }

        const request = await ExpenseRequest.create({
            messId: mess._id,
            requesterId: user._id,
            managerId: mess.managerId,
            expenseType,
            name: nameTrim,
            amount: amtNum,
            date: entryDate,
            status: "pending"
        });

        return res.status(201).json({
            success: true,
            message: "Expense request submitted successfully. It is pending manager verification.",
            request
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to submit expense request.", error: error.message });
    }
};

// 2. List expense requests (typically for manager)
exports.listExpenseRequests = async (req, res) => {
    try {
        const { managerId, status } = req.query;

        let filter = {};
        if (managerId) filter.managerId = managerId;
        if (status) filter.status = status;

        const requests = await ExpenseRequest.find(filter)
            .populate("requesterId", "name email phone")
            .populate("messId", "messName")
            .sort({ createdAt: -1 });

        return res.status(200).json({ success: true, expenseRequests: requests });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to load expense requests.", error: error.message });
    }
};

// 3. Approve or reject an expense request
exports.updateExpenseRequest = async (req, res) => {
    try {
        const authUserId = req.user?.id;
        const { requestId, action } = req.body; // action: "approved" or "rejected"

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authentication required." });
        }

        if (!["approved", "rejected"].includes(action)) {
            return res.status(400).json({ success: false, message: "Invalid action. Use 'approved' or 'rejected'." });
        }

        const request = await ExpenseRequest.findById(requestId);
        if (!request) {
            return res.status(404).json({ success: false, message: "Expense request not found." });
        }

        if (String(request.managerId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "Only the mess manager can verify expense requests." });
        }

        if (request.status !== "pending") {
            return res.status(409).json({ success: false, message: `This request has already been ${request.status}.` });
        }

        request.status = action;
        await request.save();

        if (action === "approved") {
            const mess = await Mess.findById(request.messId);
            if (!mess) {
                return res.status(404).json({ success: false, message: "Associated mess not found." });
            }

            const now = new Date();

            if (request.expenseType === "daily_expense") {
                if (!mess.daily_expenses) mess.daily_expenses = [];
                mess.daily_expenses.push({
                    item: request.name,
                    amount: request.amount,
                    date: request.date,
                    addedBy: request.requesterId
                });
            } else if (request.expenseType === "monthly_utility") {
                if (!mess.monthly_utilities) mess.monthly_utilities = [];
                mess.monthly_utilities.push({
                    name: request.name,
                    amount: request.amount,
                    date: request.date,
                    addedBy: request.requesterId
                });
            }

            // Recalculate totals
            recalcMessTotals(mess, request.date);
            await mess.save();
        }

        return res.status(200).json({
            success: true,
            message: `Expense request ${action} successfully.`,
            request
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to update expense request.", error: error.message });
    }
};
