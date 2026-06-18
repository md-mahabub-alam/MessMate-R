import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import About from "./pages/About";
import Contact from "./pages/Contact";
import InfoPortal from "./pages/InfoPortal";
import MessContact from "./pages/MessContact";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import MyMess from "./pages/MyMess";
import CreateMess from "./pages/CreateMess";
import JoinMess from "./pages/JoinMess";
import Members from "./pages/Members";
import DailyExpenses from "./pages/DailyExpenses";
import Expense from "./pages/Expense";
import MealEntry from "./pages/MealEntry";
import MealList from "./pages/MealList";
import ManagerDashboard from "./pages/ManagerDashboard";
import ManageMember from "./pages/ManageMember";
import ReportManager from "./pages/ReportManager";
import Notifications from "./pages/Notifications";
import NoticeUpload from "./pages/NoticeUpload";
import Settings from "./pages/Settings";
import Profile from "./pages/Profile";
import ManageProfile from "./pages/ManageProfile";
import AllDue from "./pages/AllDue";
import Payment from "./pages/Payment";
import Utilities from "./pages/Utilities";

export default function App() {
  return (
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy" element={<InfoPortal defaultTab="privacy" />} />
        <Route path="/terms" element={<InfoPortal defaultTab="terms" />} />
        <Route path="/help" element={<InfoPortal defaultTab="help" />} />
        <Route path="/mess-contact/:messId" element={<MessContact />} />
        
        {/* Auth / Guest Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Dashboard Routes */}
        <Route path="/mymess" element={<MyMess />} />
        <Route path="/create-mess" element={<CreateMess />} />
        <Route path="/join-mess" element={<JoinMess />} />
        <Route path="/members" element={<Members />} />
        <Route path="/daily-expenses" element={<DailyExpenses />} />
        <Route path="/expense" element={<Expense />} />
        <Route path="/meal-entry" element={<MealEntry />} />
        <Route path="/meal-list" element={<MealList />} />
        <Route path="/manager" element={<ManagerDashboard />} />
        <Route path="/manage-member" element={<ManageMember />} />
        <Route path="/report" element={<ReportManager />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/notice-upload" element={<NoticeUpload />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/manage-profile" element={<ManageProfile />} />
        <Route path="/all-due" element={<AllDue />} />
        <Route path="/payment" element={<Payment />} />
        <Route path="/utilities" element={<Utilities />} />

        {/* Fallback redirect to public Home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
