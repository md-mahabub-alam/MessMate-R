const Mess = require("../models/mess");
const User = require("../models/user");
const MemberTransaction = require("../models/memberTransaction");
const MessReport = require("../models/messReport");
const MessNotice = require("../models/messNotice");
const bcrypt = require("bcryptjs");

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

const logMemberIdString = (log) => {
    const raw = log?.memberId;
    if (!raw) return "";
    if (typeof raw === "object" && raw._id) return String(raw._id);
    return String(raw);
};

/** Meals logged for one member in the calendar month of monthAnchor (member_meal_logs only). */
const countMemberMealsInMonthFromLogs = (logs, memberId, monthDate = new Date()) => {
    const { start, end } = getMonthRange(monthDate);
    const mid = String(memberId);
    let total = 0;
    for (const log of logs || []) {
        if (logMemberIdString(log) !== mid) continue;
        const dt = parseDateKey(log.dateKey);
        if (!dt || dt < start || dt >= end) continue;
        total +=
            (Number(log.breakfast) || 0) +
            (Number(log.lunch) || 0) +
            (Number(log.dinner) || 0);
    }
    return total;
};

/**
 * Profile meal stats: memberTotalMeals × currentMealRate (e.g. 3 meals × rate, 5 meals × same rate).
 * currentMealRate = month expense / total mess meals this month when that total > 0; else persisted mess.avgMealRate.
 */
exports.getProfileMealSummaryForUser = async (userId, messId, monthAnchor = new Date()) => {
    const mess = await Mess.findById(messId).select(
        "messName avgMealRate member_meal_logs monthly_utilities daily_expenses meal_entries currentMonthMeal currentMonthExpense"
    );
    if (!mess) return null;

    const monthlyUtilitiesTotal = sumCurrentMonthAmount(mess.monthly_utilities, "amount", monthAnchor);
    const dailyExpensesTotal = sumCurrentMonthAmount(mess.daily_expenses, "amount", monthAnchor);
    const currentMonthExpense = monthlyUtilitiesTotal + dailyExpensesTotal;
    const totalMessMealsThisMonth = computeCurrentMonthMeal(mess, monthAnchor);
    const recomputedRate =
        totalMessMealsThisMonth > 0 ? currentMonthExpense / totalMessMealsThisMonth : 0;
    const persistedRate = Number(mess.avgMealRate) || 0;
    const currentMealRate = recomputedRate > 0 ? recomputedRate : persistedRate;

    const memberTotalMeals = countMemberMealsInMonthFromLogs(mess.member_meal_logs, userId, monthAnchor);
    const mealCostThisMonth = memberTotalMeals * currentMealRate;

    return {
        messName: mess.messName || null,
        mealsThisMonth: memberTotalMeals,
        mealCostThisMonth: Math.round(mealCostThisMonth * 100) / 100,
        avgMealRate: Math.round(currentMealRate * 10000) / 10000,
    };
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

// --- Helper Function for Location Parsing ---
const parseLocationString = (locationString) => {
    // Expected format from frontend: "Area/Thana, District, Division"
    if (!locationString) {
        throw new Error("Location data is missing.");
    }
    
    const locationParts = locationString.split(',').map(part => part.trim());

    if (locationParts.length !== 3) {
        // This should ideally be caught by validation middleware, but it's good practice to check
        throw new Error("Location data format is incorrect. Expected: Area, District, Division.");
    }

    const [areaThana, district, division] = locationParts;
    
    return { division, district, areaThana };
};


// ====================================================================

exports.createMess = async (req, res) => {
    try {
        const { messName, messPassword, totalSeats, location, managerId, latitude, longitude } = req.body;

        // 1. Basic Existence Check (Should be handled by authMiddleware)
        const user = await User.findById(managerId);
        if (!user) return res.status(404).json({ success: false, message: "User not found." });

        // 2. Business Logic Check: User is already a manager
        if (user.role === "manager") { // Check user role for quick response
            return res.status(409).json({ success: false, message: "You are already managing a mess." });
        }
        
        // 3. Parse Location String into Object (NEW REQUIREMENT)
        let structuredLocation;
        try {
            structuredLocation = parseLocationString(location);
            if (latitude !== undefined && latitude !== null && latitude !== "") {
                structuredLocation.latitude = Number(latitude);
            }
            if (longitude !== undefined && longitude !== null && longitude !== "") {
                structuredLocation.longitude = Number(longitude);
            }
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }

        // 4. Check for existing Mess with the same name (Handle unique constraint)
        const existingMess = await Mess.findOne({ messName });
        if (existingMess) {
             return res.status(409).json({ success: false, message: "A mess with this name already exists." });
        }

        // 5. Hash Password
        const hashedPass = await bcrypt.hash(messPassword, 10);

        // 6. Create Mess
        const mess = await Mess.create({
            messName,
            messPassword: hashedPass,
            totalSeats,
            // availableSeats is set automatically by the schema's pre-save hook!
            location: structuredLocation, // Use the structured object
            managerId,
            members: [managerId]
        });

        // 7. Update User Role and messId
        user.role = "manager";
        user.messId = mess._id;
        // User.save() will now fire validation for the updated role and messId
        await user.save();

        // 8. Success Response
        res.status(201).json({ success: true, message: "Mess created successfully!", mess, updatedUser: user });

    } catch (error) {
        // Handle Mongoose/DB Errors
        if (error.code === 11000) { // Duplicate key error (e.g., if managerId is already unique)
            return res.status(409).json({ success: false, message: "A resource conflict occurred. Manager ID might already be linked to a mess." });
        }
        // Handle Validation Errors (e.g., Location enum failed, totalSeats min failed)
        if (error.name === 'ValidationError') {
            return res.status(400).json({ success: false, message: error.message });
        }
        // Default Server Error
        res.status(500).json({ success: false, message: "Internal Server Error during mess creation.", error: error.message });
    }
};

// ====================================================================

exports.joinMess = async (req, res) => {
    try {
        const { messName, messPassword, userId } = req.body;

        const user = await User.findById(userId);

        // 1. Check if user is already in a mess
        if (user.messId) {
            return res.status(409).json({ success: false, message: "You have already joined a mess." });
        }

        // 2. Find the Mess
        const mess = await Mess.findOne({ messName });
        if (!mess) return res.status(404).json({ success: false, message: "Mess not found." });

        // 3. Verify Password
        const match = await bcrypt.compare(messPassword, mess.messPassword);
        if (!match) return res.status(401).json({ success: false, message: "Incorrect password." });

        // 4. Check Seat Availability
        if (mess.availableSeats <= 0) {
            return res.status(409).json({ success: false, message: "No seats available in the mess." });
        }

        // 5. Update Mess Data
        mess.members.push(userId);
        mess.availableSeats -= 1;
        await mess.save();

        // 6. Update User Data
        user.role = "member";
        user.messId = mess._id;
        await user.save();

        // 7. Success Response
        res.status(200).json({ success: true, message: "Successfully joined the mess!", updatedUser: user, mess });

    } catch (error) {
        // Default Server Error
        res.status(500).json({ success: false, message: "Internal Server Error during mess joining.", error: error.message });
    }
};




exports.getMessDetails = async (req, res) => {
    try {
        const messId = req.params.messId;
        const asOfRaw = req.query.asOf;
        let monthAnchor = new Date();
        if (typeof asOfRaw === "string") {
            const parsed = parseDateKey(asOfRaw);
            if (parsed) monthAnchor = parsed;
        }

        const mess = await Mess.findById(messId)
            .populate("managerId", "name email phone role")
            .populate({
                path: "daily_expenses.addedBy",
                select: "name email"
            })
            .populate({
                path: "monthly_utilities.addedBy",
                select: "name email"
            });

        if (!mess) {
            return res.status(404).json({ message: "Mess not found" });
        }

        const monthlyUtilitiesTotal = sumCurrentMonthAmount(mess.monthly_utilities, "amount", monthAnchor);
        const dailyExpensesTotal = sumCurrentMonthAmount(mess.daily_expenses, "amount", monthAnchor);
        const currentMonthExpense = monthlyUtilitiesTotal + dailyExpensesTotal;
        const currentMonthMeal = computeCurrentMonthMeal(mess, monthAnchor);
        const avgMealRate = currentMonthMeal > 0
            ? currentMonthExpense / currentMonthMeal
            : 0;

        const managerId = mess.managerId?._id ? mess.managerId._id.toString() : null;
        // Source of truth: all users with this messId (matches getMessMembers; mess.members can be stale/empty).
        const memberUsers = await User.find({ messId: mess._id })
            .select("name email phone role")
            .sort({ role: 1, name: 1 });
        const members = memberUsers.map((u) => ({
            _id: u._id.toString(),
            name: u.name || "Unknown",
            email: u.email || "",
            phone: u.phone || "",
            role: u.role || "member",
        }));

        const memberMealMonthTotals = {};
        const { start, end } = getMonthRange(monthAnchor);
        for (const log of mess.member_meal_logs || []) {
            const dt = parseDateKey(log.dateKey);
            if (!dt || dt < start || dt >= end) continue;
            const mid = log.memberId.toString();
            const add =
                (Number(log.breakfast) || 0) + (Number(log.lunch) || 0) + (Number(log.dinner) || 0);
            memberMealMonthTotals[mid] = (memberMealMonthTotals[mid] || 0) + add;
        }

        // Format response exactly as frontend needs
        const formattedMess = {
            managerId,
            messName: mess.messName,
            managerName: mess.managerId ? mess.managerId.name : "Unknown",
            managerEmail: mess.managerId ? mess.managerId.email : "",
            managerPhone: mess.managerId ? mess.managerId.phone : "",
            availableSeats: mess.availableSeats,
            totalSeats: mess.totalSeats,
            avgMealRate,
            previousMealRate: mess.previousMealRate || 0,
            currentMonthExpense,
            currentMonthMeal,
            monthlyUtilities: mess.monthly_utilities || [],
            dailyExpenses: mess.daily_expenses || [],
            memberMealMonthTotals,
            members,
            location: mess.location
        };

        return res.status(200).json(formattedMess);

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
};

exports.updateMonthlyTotals = async (req, res) => {
    try {
        const { messId } = req.params;
        const authUserId = req.user?.id;
        const expenseDelta = Number(req.body.expenseDelta) || 0;
        const expenseType = req.body.expenseType;
        const dailyExpense = req.body.dailyExpense || null;
        const monthlyUtilities = Array.isArray(req.body.monthlyUtilities) ? req.body.monthlyUtilities : [];
        const requesterId = req.body.requesterId;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authenticated user is required." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }

        if (expenseDelta < 0) {
            return res.status(400).json({ success: false, message: "Deltas must be non-negative." });
        }

        const mess = await Mess.findById(messId);
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found" });
        }
        if (String(mess.managerId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "Only manager can update monthly totals." });
        }

        const now = new Date();

        if (expenseType === "monthly_utility" && monthlyUtilities.length > 0) {
            const utilityRows = monthlyUtilities
                .map((entry) => ({
                    name: String(entry?.name || "").trim(),
                    amount: Number(entry?.amount || 0),
                    date: entry?.date ? new Date(entry.date) : now,
                    addedBy: authUserId
                }))
                .filter((entry) => entry.name && Number.isFinite(entry.amount) && entry.amount > 0 && !Number.isNaN(entry.date.getTime()));

            if (!mess.monthly_utilities) mess.monthly_utilities = [];
            mess.monthly_utilities.push(...utilityRows);
        } else if (expenseType === "daily_expense" && dailyExpense) {
            const item = String(dailyExpense.item || "").trim();
            const amount = Number(dailyExpense.amount || 0);
            const entryDate = dailyExpense.date ? new Date(dailyExpense.date) : now;

            if (!item || !Number.isFinite(amount) || amount <= 0 || Number.isNaN(entryDate.getTime())) {
                return res.status(400).json({ success: false, message: "Invalid daily expense payload." });
            }

            if (!mess.daily_expenses) mess.daily_expenses = [];
            mess.daily_expenses.push({ item, amount, date: entryDate, addedBy: authUserId });
        } else if (expenseDelta > 0) {
            // Backward compatibility for older clients that only send expenseDelta.
            if (!mess.daily_expenses) mess.daily_expenses = [];
            mess.daily_expenses.push({ item: "General Expense", amount: expenseDelta, date: now, addedBy: authUserId });
        }

        const { monthlyUtilitiesTotal, dailyExpensesTotal, currentMonthExpense, currentMonthMeal } = recalcMessTotals(mess, now);

        await mess.save();

        return res.status(200).json({
            success: true,
            message: "Monthly totals updated successfully.",
            currentMonthExpense: mess.currentMonthExpense,
            currentMonthMeal: mess.currentMonthMeal,
            avgMealRate: mess.avgMealRate,
            monthlyUtilitiesTotal,
            dailyExpensesTotal
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to update monthly totals.", error: error.message });
    }
};

exports.getMealEntriesForDay = async (req, res) => {
    try {
        const { messId } = req.params;
        const { requesterId, dateKey } = req.query;
        const authUserId = req.user?.id;

        if (!authUserId || !dateKey) {
            return res.status(400).json({ success: false, message: "Authenticated user and dateKey are required." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }
        if (!parseDateKey(dateKey)) {
            return res.status(400).json({ success: false, message: "dateKey must be YYYY-MM-DD." });
        }

        const mess = await Mess.findById(messId).select("managerId member_meal_logs");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found" });
        }
        if (mess.managerId.toString() !== authUserId.toString()) {
            return res.status(403).json({ success: false, message: "Only the mess manager can view meal entries." });
        }

        const entries = (mess.member_meal_logs || [])
            .filter((log) => log.dateKey === dateKey)
            .map((log) => ({
                memberId: log.memberId.toString(),
                dateKey: log.dateKey,
                breakfast: Number(log.breakfast) || 0,
                lunch: Number(log.lunch) || 0,
                dinner: Number(log.dinner) || 0,
            }));

        return res.status(200).json({ success: true, dateKey, entries });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to fetch meal entries.", error: error.message });
    }
};

exports.submitMealEntry = async (req, res) => {
    try {
        const { messId } = req.params;
        const { requesterId, dateKey, entries } = req.body;
        const authUserId = req.user?.id;

        if (!authUserId || !dateKey || !Array.isArray(entries)) {
            return res.status(400).json({ success: false, message: "Authenticated user, dateKey, and entries array are required." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }
        if (!parseDateKey(dateKey)) {
            return res.status(400).json({ success: false, message: "dateKey must be YYYY-MM-DD." });
        }

        const mess = await Mess.findById(messId).select(
            "managerId member_meal_logs monthly_utilities daily_expenses meal_entries currentMonthMeal currentMonthExpense avgMealRate"
        );
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found" });
        }
        if (mess.managerId.toString() !== authUserId.toString()) {
            return res.status(403).json({ success: false, message: "Only the mess manager can submit meal entries." });
        }

        const allowedUserRows = await User.find({ messId: mess._id }).select("_id");
        const allowedIds = new Set(allowedUserRows.map((u) => u._id.toString()));

        if (!mess.member_meal_logs) mess.member_meal_logs = [];

        for (const row of entries) {
            const memberId = row?.memberId != null ? String(row.memberId) : "";
            if (!memberId || !allowedIds.has(memberId)) {
                return res.status(400).json({ success: false, message: "Invalid or non-member user in entries." });
            }
            const breakfast = Math.max(0, Math.floor(Number(row.breakfast) || 0));
            const lunch = Math.max(0, Math.floor(Number(row.lunch) || 0));
            const dinner = Math.max(0, Math.floor(Number(row.dinner) || 0));

            const idx = mess.member_meal_logs.findIndex(
                (log) => log.memberId.toString() === memberId && log.dateKey === dateKey
            );
            if (idx >= 0) {
                mess.member_meal_logs[idx].breakfast = breakfast;
                mess.member_meal_logs[idx].lunch = lunch;
                mess.member_meal_logs[idx].dinner = dinner;
            } else {
                mess.member_meal_logs.push({
                    memberId,
                    dateKey,
                    breakfast,
                    lunch,
                    dinner,
                });
            }
        }

        const now = parseDateKey(dateKey) || new Date();
        recalcMessTotals(mess, now);
        await mess.save();

        const perMemberTotals = {};
        const { start, end } = getMonthRange(now);
        for (const log of mess.member_meal_logs || []) {
            const dt = parseDateKey(log.dateKey);
            if (!dt || dt < start || dt >= end) continue;
            const mid = log.memberId.toString();
            const add = (Number(log.breakfast) || 0) + (Number(log.lunch) || 0) + (Number(log.dinner) || 0);
            perMemberTotals[mid] = (perMemberTotals[mid] || 0) + add;
        }

        return res.status(200).json({
            success: true,
            message: "Meal entry saved.",
            dateKey,
            currentMonthMeal: mess.currentMonthMeal,
            currentMonthExpense: mess.currentMonthExpense,
            avgMealRate: mess.avgMealRate,
            perMemberMonthTotals: perMemberTotals,
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to save meal entry.", error: error.message });
    }
};

exports.updateMessName = async (req, res) => {
    try {
        const { messId } = req.params;
        const { requesterId, messName } = req.body;
        const authUserId = req.user?.id;

        const nextName = String(messName || "").trim();
        if (!authUserId || !nextName) {
            return res.status(400).json({ success: false, message: "Authenticated user and messName are required." });
        }
        if (nextName.length < 3) {
            return res.status(400).json({ success: false, message: "Mess name must be at least 3 characters long." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }

        const mess = await Mess.findById(messId);
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found." });
        }

        if (String(mess.managerId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "Only manager can update mess name." });
        }

        const duplicate = await Mess.findOne({ messName: nextName, _id: { $ne: mess._id } }).select("_id");
        if (duplicate) {
            return res.status(409).json({ success: false, message: "A mess with this name already exists." });
        }

        mess.messName = nextName;
        await mess.save();

        return res.status(200).json({
            success: true,
            message: "Mess name updated successfully.",
            mess: {
                _id: mess._id,
                messName: mess.messName
            }
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to update mess name.", error: error.message });
    }
};

exports.deleteMess = async (req, res) => {
    try {
        const { messId } = req.params;
        const { requesterId } = req.body;
        const authUserId = req.user?.id;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authenticated user is required." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }

        const mess = await Mess.findById(messId).select("managerId members messName");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found." });
        }

        if (String(mess.managerId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "Only manager can delete this mess." });
        }

        const memberIds = Array.from(new Set((mess.members || []).map((id) => id.toString())));
        if (memberIds.length) {
            await User.updateMany(
                { _id: { $in: memberIds } },
                {
                    $set: {
                        messId: null,
                        role: "none",
                        dueAmount: 0,
                        memberNote: ""
                    }
                }
            );
        }

        await MemberTransaction.deleteMany({ messId: mess._id });
        await Mess.deleteOne({ _id: mess._id });

        return res.status(200).json({
            success: true,
            message: "Mess deleted successfully.",
            deletedMessId: messId,
            deletedMessName: mess.messName || ""
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to delete mess.", error: error.message });
    }
};

exports.getMessMembers = async (req, res) => {
    try {
        const { messId } = req.params;

        const mess = await Mess.findById(messId).select("messName managerId");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found" });
        }

        const users = await User.find({ messId })
            .select("name email phone role dueAmount memberNote")
            .sort({ role: 1, name: 1 });

        const members = users.map((user) => ({
            _id: user._id.toString(),
            name: user.name || "Unknown",
            email: user.email || "",
            phone: user.phone || "",
            role: user.role || "member",
            dueAmount: Number(user.dueAmount) || 0,
            memberNote: user.memberNote || "",
        }));

        return res.status(200).json({
            success: true,
            messId,
            messName: mess.messName || "",
            managerId: mess.managerId ? mess.managerId.toString() : null,
            members,
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to fetch mess members.", error: error.message });
    }
};

exports.updateMemberBalanceAndNote = async (req, res) => {
    try {
        const { messId, memberId } = req.params;
        const { requesterId, dueAmount, note } = req.body;
        const authUserId = req.user?.id;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authenticated user is required." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }

        const parsedDueAmount = Number(dueAmount);
        if (!Number.isFinite(parsedDueAmount)) {
            return res.status(400).json({ success: false, message: "dueAmount must be a valid number." });
        }

        const mess = await Mess.findById(messId).select("managerId");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found" });
        }

        // Only manager can edit a member's balance and note.
        if (mess.managerId.toString() !== authUserId.toString()) {
            return res.status(403).json({ success: false, message: "Only manager can update balance and note." });
        }

        const member = await User.findById(memberId);
        if (!member || !member.messId || member.messId.toString() !== messId.toString()) {
            return res.status(404).json({ success: false, message: "Member not found in this mess." });
        }

        member.dueAmount = parsedDueAmount;
        member.memberNote = typeof note === "string" ? note.trim() : "";
        await member.save();

        return res.status(200).json({
            success: true,
            message: "Member balance and note updated successfully.",
            member: {
                _id: member._id.toString(),
                dueAmount: Number(member.dueAmount) || 0,
                memberNote: member.memberNote || "",
            },
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to update member balance and note.", error: error.message });
    }
};

exports.updateMessMemberRole = async (req, res) => {
    try {
        const { messId, memberId } = req.params;
        const { requesterId, role } = req.body;
        const authUserId = req.user?.id;

        if (!authUserId || !role) {
            return res.status(400).json({ success: false, message: "Authenticated user and role are required." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }

        if (!["manager", "member", "none"].includes(role)) {
            return res.status(400).json({ success: false, message: "Invalid role value." });
        }

        const mess = await Mess.findById(messId).select("managerId members");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found" });
        }

        if (mess.managerId.toString() !== authUserId.toString()) {
            return res.status(403).json({ success: false, message: "Only manager can update member role." });
        }

        const member = await User.findById(memberId);
        if (!member || !member.messId || member.messId.toString() !== messId.toString()) {
            return res.status(404).json({ success: false, message: "Member not found in this mess." });
        }

        if (member._id.toString() === mess.managerId.toString()) {
            return res.status(400).json({ success: false, message: "Manager role cannot be changed here." });
        }

        member.role = role;
        await member.save();

        return res.status(200).json({
            success: true,
            message: "Member role updated successfully.",
            member: {
                _id: member._id.toString(),
                role: member.role,
            },
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to update member role.", error: error.message });
    }
};

exports.removeMessMember = async (req, res) => {
    try {
        const { messId, memberId } = req.params;
        const authUserId = req.user?.id;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authenticated user is required." });
        }

        const mess = await Mess.findById(messId).select("managerId members availableSeats totalSeats");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found" });
        }

        if (mess.managerId.toString() !== authUserId.toString()) {
            return res.status(403).json({ success: false, message: "Only manager can remove members." });
        }

        if (memberId.toString() === mess.managerId.toString()) {
            return res.status(400).json({ success: false, message: "Manager cannot be removed from mess." });
        }

        const member = await User.findById(memberId);
        if (!member || !member.messId || member.messId.toString() !== messId.toString()) {
            return res.status(404).json({ success: false, message: "Member not found in this mess." });
        }

        mess.members = (mess.members || []).filter((id) => id.toString() !== memberId.toString());
        if (typeof mess.availableSeats === "number" && typeof mess.totalSeats === "number") {
            mess.availableSeats = Math.min(mess.totalSeats, mess.availableSeats + 1);
        }
        await mess.save();

        member.messId = null;
        member.role = "none";
        await member.save();

        return res.status(200).json({ success: true, message: "Member removed successfully." });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to remove member.", error: error.message });
    }
};

exports.addMemberTransaction = async (req, res) => {
    try {
        const { messId, memberId } = req.params;
        const { requesterId, type, amount, note, paymentMethod } = req.body;
        const authUserId = req.user?.id;

        if (!authUserId || !type) {
            return res.status(400).json({ success: false, message: "Authenticated user and type are required." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }
        if (!["due", "payment", "adjustment"].includes(type)) {
            return res.status(400).json({ success: false, message: "Invalid transaction type." });
        }

        const parsedAmount = Number(amount);
        if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
            return res.status(400).json({ success: false, message: "Amount must be a non-negative number." });
        }

        const mess = await Mess.findById(messId).select("managerId");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found" });
        }
        if (mess.managerId.toString() !== authUserId.toString()) {
            return res.status(403).json({ success: false, message: "Only manager can add transactions." });
        }

        const member = await User.findById(memberId).select("messId");
        if (!member || !member.messId || member.messId.toString() !== messId.toString()) {
            return res.status(404).json({ success: false, message: "Member not found in this mess." });
        }

        const transaction = await MemberTransaction.create({
            messId,
            memberId,
            type,
            amount: parsedAmount,
            note: typeof note === "string" ? note.trim() : "",
            paymentMethod: typeof paymentMethod === "string" ? paymentMethod.trim() : "",
            createdBy: authUserId,
        });

        return res.status(201).json({
            success: true,
            message: "Transaction added successfully.",
            transaction,
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to add transaction.", error: error.message });
    }
};

exports.getMemberTransactions = async (req, res) => {
    try {
        const { messId, memberId } = req.params;
        const { requesterId } = req.query;
        const authUserId = req.user?.id;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authenticated user is required." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }

        const mess = await Mess.findById(messId).select("managerId");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found" });
        }
        if (mess.managerId.toString() !== authUserId.toString()) {
            return res.status(403).json({ success: false, message: "Only manager can view transactions." });
        }

        const transactions = await MemberTransaction.find({ messId, memberId })
            .sort({ createdAt: -1 })
            .limit(100)
            .select("type amount note paymentMethod createdAt");

        return res.status(200).json({ success: true, transactions });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to fetch transactions.", error: error.message });
    }
};

const ALLOWED_REPORT_TYPES = MessReport.REPORT_TYPES || [];

exports.submitMessReport = async (req, res) => {
    try {
        const authUserId = req.user?.id;
        const { messId } = req.params;
        const { requesterId, reportType, subject, details, contact } = req.body;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authentication required." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }
        if (!reportType || !ALLOWED_REPORT_TYPES.includes(reportType)) {
            return res.status(400).json({ success: false, message: "Invalid or missing report category." });
        }
        const subjectTrim = typeof subject === "string" ? subject.trim() : "";
        const detailsTrim = typeof details === "string" ? details.trim() : "";
        if (!subjectTrim || !detailsTrim) {
            return res.status(400).json({ success: false, message: "Subject and details are required." });
        }

        const mess = await Mess.findById(messId).select("managerId messName");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found." });
        }

        const member = await User.findById(authUserId).select("messId");
        if (!member?.messId || member.messId.toString() !== messId.toString()) {
            return res.status(403).json({
                success: false,
                message: "You must belong to this mess to submit a report to its manager.",
            });
        }

        const contactTrim = typeof contact === "string" ? contact.trim().slice(0, 320) : "";

        const report = await MessReport.create({
            messId,
            managerId: mess.managerId,
            reporterId: authUserId,
            reportType,
            subject: subjectTrim.slice(0, 240),
            details: detailsTrim.slice(0, 8000),
            contact: contactTrim,
        });

        return res.status(201).json({
            success: true,
            message: "Report submitted. Your mess manager will see it on their dashboard.",
            report: {
                _id: report._id,
                messId: report.messId.toString(),
                managerId: report.managerId.toString(),
                reportType: report.reportType,
                subject: report.subject,
                createdAt: report.createdAt,
            },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to submit report.", error: error.message });
    }
};

exports.getMessReportsForManager = async (req, res) => {
    try {
        const authUserId = req.user?.id;
        const { messId } = req.params;
        const { requesterId } = req.query;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authentication required." });
        }
        if (requesterId && String(requesterId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "requesterId does not match authenticated user." });
        }

        const mess = await Mess.findById(messId).select("managerId");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found." });
        }
        if (mess.managerId.toString() !== authUserId.toString()) {
            return res.status(403).json({ success: false, message: "Only the mess manager can view member reports." });
        }

        const reports = await MessReport.find({ messId })
            .sort({ createdAt: -1 })
            .limit(100)
            .populate("reporterId", "name email phone")
            .lean();

        const formatted = reports.map((r) => ({
            _id: r._id,
            reportType: r.reportType,
            subject: r.subject,
            details: r.details,
            contact: r.contact || "",
            status: r.status,
            createdAt: r.createdAt,
            reporter: r.reporterId
                ? {
                      name: r.reporterId.name || "",
                      email: r.reporterId.email || "",
                      phone: r.reporterId.phone || "",
                  }
                : null,
        }));

        return res.status(200).json({ success: true, reports: formatted });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to load reports.", error: error.message });
    }
};

exports.markMessReportRead = async (req, res) => {
    try {
        const authUserId = req.user?.id;
        const { messId, reportId } = req.params;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authentication required." });
        }

        const mess = await Mess.findById(messId).select("managerId");
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found." });
        }
        if (mess.managerId.toString() !== authUserId.toString()) {
            return res.status(403).json({ success: false, message: "Only the mess manager can update reports." });
        }

        const updated = await MessReport.findOneAndUpdate(
            { _id: reportId, messId },
            { status: "read" },
            { new: true }
        ).lean();

        if (!updated) {
            return res.status(404).json({ success: false, message: "Report not found." });
        }

        return res.status(200).json({ success: true, message: "Marked as read.", report: { _id: updated._id, status: updated.status } });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to update report.", error: error.message });
    }
};

exports.getAllMesses = async (req, res) => {
    try {
        const messes = await Mess.find()
            .select("-messPassword")
            .populate("managerId", "name email phone");
        return res.status(200).json({ success: true, count: messes.length, messes });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to fetch messes.", error: error.message });
    }
};

exports.addMessMemberDirectly = async (req, res) => {
    try {
        const { messId } = req.params;
        const { identifier } = req.body;
        const authUserId = req.user?.id;

        if (!authUserId || !identifier) {
            return res.status(400).json({ success: false, message: "Authenticated user and member email/phone are required." });
        }

        const mess = await Mess.findById(messId);
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found." });
        }

        // Only manager can add members directly
        if (String(mess.managerId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "Only the manager can add members directly." });
        }

        // Check seat availability
        if (mess.availableSeats <= 0) {
            return res.status(409).json({ success: false, message: "No seats available in this mess." });
        }

        // Find user by email or phone
        const user = await User.findOne({
            $or: [
                { email: identifier.trim() },
                { phone: identifier.trim() }
            ]
        });

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found. They must sign up first." });
        }

        // Check if user is already in a mess
        if (user.messId) {
            return res.status(409).json({ success: false, message: "This user is already a member of a mess." });
        }

        // Add user to mess
        const isAlreadyMember = mess.members.some(
            (memberId) => memberId.toString() === user._id.toString()
        );

        if (!isAlreadyMember) {
            mess.members.push(user._id);
            mess.availableSeats = Math.max(0, mess.availableSeats - 1);
            await mess.save();
        }

        // Update user
        user.role = "member";
        user.messId = mess._id;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Member added successfully!",
            member: {
                _id: user._id.toString(),
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role
            }
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to add member directly.", error: error.message });
    }
};

exports.calculateAndApplyDues = async (req, res) => {
    try {
        const { messId } = req.params;
        const authUserId = req.user?.id;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authenticated user is required." });
        }

        const mess = await Mess.findById(messId);
        if (!mess) {
            return res.status(404).json({ success: false, message: "Mess not found" });
        }

        if (String(mess.managerId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "Only the mess manager can calculate and apply dues." });
        }

        // 1. Get all members in the mess
        const members = await User.find({ messId: mess._id });
        if (members.length === 0) {
            return res.status(400).json({ success: false, message: "There are no members in this mess." });
        }

        const numMembers = members.length;
        const now = new Date();

        // 2. Calculate monthly utilities total for current month
        const monthlyUtilitiesTotal = sumCurrentMonthAmount(mess.monthly_utilities, "amount", now);
        const utilityPerMember = monthlyUtilitiesTotal / numMembers;

        // 3. Calculate daily bazaar costs (daily expenses total) for current month
        const totalDailyCost = sumCurrentMonthAmount(mess.daily_expenses, "amount", now);

        // 4. Calculate total meals consumed this month in the mess
        const totalMeals = computeCurrentMonthMeal(mess, now);

        // 5. Calculate meal rate
        const mealRate = totalMeals > 0 ? totalDailyCost / totalMeals : 0;

        const results = [];

        // 6. Update each member
        for (const member of members) {
            // Revert any previous auto-calculated dues for the current calendar month
            const { start, end } = getMonthRange(now);
            const existingTx = await MemberTransaction.findOne({
                messId: mess._id,
                memberId: member._id,
                type: "due",
                note: { $regex: /^Auto-calculated monthly dues/i },
                createdAt: { $gte: start, $lt: end }
            });

            if (existingTx) {
                member.dueAmount = (Number(member.dueAmount) || 0) - existingTx.amount;
                await MemberTransaction.deleteOne({ _id: existingTx._id });
                
                const monthName = now.toLocaleString("en-US", { month: "long" });
                const year = now.getFullYear();
                const noticeTitle = `Monthly Dues Auto-Calculated - ${monthName} ${year}`;
                await MessNotice.deleteMany({
                    messId: mess._id,
                    targetUserId: member._id,
                    title: noticeTitle
                });

                if (member.memberNote) {
                    member.memberNote = member.memberNote
                        .split("\n")
                        .filter(line => !line.includes("Auto-calculated Monthly Dues"))
                        .join("\n")
                        .trim();
                }
            }

            // Calculate member total meals
            const memberTotalMeals = countMemberMealsInMonthFromLogs(mess.member_meal_logs, member._id, now);
            const memberMealCost = memberTotalMeals * mealRate;
            const amountToAdd = utilityPerMember + memberMealCost;

            // Round values to 2 decimal places
            const roundedAmountToAdd = Math.round(amountToAdd * 100) / 100;
            const roundedUtilityPerMember = Math.round(utilityPerMember * 100) / 100;
            const roundedMemberMealCost = Math.round(memberMealCost * 100) / 100;

            // Update user's dueAmount
            member.dueAmount = (Number(member.dueAmount) || 0) + roundedAmountToAdd;

            // Append to note
            const dateStr = now.toLocaleDateString();
            const logMsg = `[${dateStr}] Auto-calculated Monthly Dues: Total added ৳${roundedAmountToAdd} (Utilities share: ৳${roundedUtilityPerMember}, Meals cost: ৳${roundedMemberMealCost} for ${memberTotalMeals} meals).`;
            member.memberNote = [member.memberNote || "", logMsg].filter(Boolean).join("\n");
            
            await member.save();

            // Log a transaction record
            await MemberTransaction.create({
                messId: mess._id,
                memberId: member._id,
                type: "due",
                amount: roundedAmountToAdd,
                note: `Auto-calculated monthly dues: Utilities ৳${roundedUtilityPerMember} + Meals ৳${roundedMemberMealCost}`,
                createdBy: authUserId
            });

            // Create targeted notice / notification
            const monthName = now.toLocaleString("en-US", { month: "long" });
            const year = now.getFullYear();
            const noticeTitle = `Monthly Dues Auto-Calculated - ${monthName} ${year}`;
            const noticeContent = `Hello ${member.name},

Your monthly dues have been auto-calculated and applied.

--- Mess Billing Overview ---
• Total Utilities: ৳${Math.round(monthlyUtilitiesTotal * 100) / 100}
• Total Bazar Cost: ৳${Math.round(totalDailyCost * 100) / 100}
• Total Consumed Meals: ${totalMeals} meals
• Calculated Meal Rate: ৳${Math.round(mealRate * 10000) / 10000} per meal

--- Your Individual Billing ---
• Consumed Meals: ${memberTotalMeals} meals
• Meal Cost: ৳${roundedMemberMealCost}
• Utilities Share: ৳${roundedUtilityPerMember}
• Total Added Dues: ৳${roundedAmountToAdd}

Your updated outstanding balance is ৳${Math.round(member.dueAmount * 100) / 100}.`;

            await MessNotice.create({
                messId: mess._id,
                targetUserId: member._id,
                title: noticeTitle,
                content: noticeContent,
                priority: "important",
                createdBy: authUserId,
            });

            results.push({
                memberId: member._id,
                memberName: member.name,
                meals: memberTotalMeals,
                mealCost: roundedMemberMealCost,
                utilityShare: roundedUtilityPerMember,
                totalAdded: roundedAmountToAdd,
                newDue: member.dueAmount
            });
        }

        return res.status(200).json({
            success: true,
            message: "Dues calculated and applied successfully to all members.",
            summary: {
                totalMembers: numMembers,
                monthlyUtilitiesTotal,
                utilityPerMember: Math.round(utilityPerMember * 100) / 100,
                totalDailyCost,
                totalMeals,
                mealRate: Math.round(mealRate * 10000) / 10000,
            },
            results
        });

    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to calculate and apply dues.", error: error.message });
    }
};

