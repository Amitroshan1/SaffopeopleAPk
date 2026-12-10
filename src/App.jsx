
import { Dashboard } from "./pages/Dashboard/Dashboard";
import { HomePage } from "./pages/HomePage";
import { createBrowserRouter, RouterProvider, Outlet } from "react-router-dom";
import { ScrollToTop } from "./components/layout/ScrollToTop";
import { NativeBackHandler } from "./mobile/native/NativeBackHandler";
import { Attendance } from "./pages/Attendance/Attendance";
import { AttendanceChangeRequest } from "./pages/Attendance/AttendanceChangeRequest";
import { Wfh } from "./pages/Wfh/Wfh";
import { WfhConvertToLeave } from "./pages/Wfh/WfhConvertToLeave";
import { Salary } from "./pages/Salary/Salary";
import { Payslip } from "./pages/Payslip/Payslip";
import { EmployeeForm16 } from "./pages/Payslip/EmployeeForm16";
import { EmployeeTaxProjection } from "./pages/Payslip/EmployeeTaxProjection";
import { TaxDeclaration } from "./pages/TaxDeclaration/TaxDeclaration";
import { TaxDeclarationFinalProof } from "./pages/TaxDeclaration/TaxDeclarationFinalProof";
import { TaxDeclarationHistory } from "./pages/TaxDeclaration/TaxDeclarationHistory";
import { TaxDeclarationHistoryDetail } from "./pages/TaxDeclaration/TaxDeclarationHistoryDetail";
import { Leaves } from "./pages/Leaves/Leaves";
import { LeaveRequestDetails, WfhRequestDetails } from "./pages/Leaves/LeaveRequestDetails";
import { LeaveChangeRequest } from "./pages/Leaves/LeaveChangeRequest";
import { ApplyLeavePage } from "./pages/Leaves/ApplyLeavePage";
import { NewsFeedPage } from "./pages/NewsFeed/NewsFeedPage";
import { CompOffLedger } from "./pages/Leaves/CompOffLedger";
import { Profile } from "./pages/Profile/components/Profile";
import ChangePassword from "./pages/Profile/ChangePassword";
import { Settings } from "./pages/Settings/Settings";
import { Downloads } from "./pages/Downloads/Downloads";
import { AppLayout } from "./components/layout/AppLayout";
import { SensitiveDataGate } from "./components/security/SensitiveDataGate";
import { UserProvider } from "./components/layout/UserContext";
import { Queries } from "./pages/Query/Queries";
import { DepartmentQueryInbox } from "./pages/Query/DepartmentQueryInbox";
import { Claims } from "./pages/Claims/Claims";
import { Separation } from "./pages/Separation/Separation";
import { NocApplication } from "./pages/Noc/NocApplication";
import { Hr } from "./pages/HR/Hr";
import { Account } from "./pages/Account/Account";
import Admin from "./pages/Admin/Admin";
import AdminLayout from "./pages/Admin/AdminLayout";
import { Manager } from "./pages/Manager/Manager";
import { ManagerLeaves } from "./pages/Manager/ManagerLeaves";
import { ManagerWfh } from "./pages/Manager/ManagerWfh";
import { ManagerResignation } from "./pages/Manager/ManagerResignation";
import { ManagerProbation } from "./pages/Manager/ManagerProbation";
import { ManagerAttendance } from "./pages/Manager/ManagerAttendance";
import { ITPanel } from "./pages/IT/ITPanel";
import ArchiveEmployees from "./pages/HR/Archive/Archive";
import ArchiveEmployeeDetails from "./pages/HR/Archive/ArchiveEmployeeDetails";
import ExitEmployee from "./pages/HR/ExitEmployee";
import { EmployeePerformance } from "./pages/Performance/EmployeePerformance";
import { HolidayCalendarUser } from "./pages/Holiday/HolidayCalendarUser";
import { ManagerPerformanceReviews } from "./pages/Manager/ManagerPerformanceReviews";
import { ManagerClaimDetails } from "./pages/Manager/ManagerClaimDetails";
/* Ensure page CSS is in main bundle so it loads in production (fixes CSS missing on deploy) */
import "./pages/Performance/EmployeePerformance.css";
import "./pages/Holiday/HolidayCalendarUser.css";

// IT Module
import InventoryDashboard from "./pages/IT/InventoryPage/InventoryDashboard";
import OpenTicket from "./pages/IT/OpenTicketPage/OpenTicket";
import ActiveDevice from "./pages/IT/ActiveDevicePage/ActiveDevice";
import AssetsDashboard from "./pages/IT/AssetsPage/AssetsDashboard";
import AddSoftWare from "./pages/IT/AssetsPage/AddSoftWare";
import AddEmployee from "./pages/IT/AssetsPage/AddEmployee";
import ITEmployeeDetails from "./pages/IT/EmployeeAssetsDetails";
import ReturnRequests from "./pages/IT/ReturnRequests";
import ITNocRequests from "./pages/IT/ITNocRequests";

// Admin Employee Management
import Employee from "./pages/Admin/Employee";
import AdminEmployeeDetails from "./pages/Admin/EmployeeDetails";
import AdminEmployeePunches from "./pages/Admin/EmployeePunches";
import AdminLeaves from "./pages/Admin/AdminLeaves";
import AdminQueries from "./pages/Admin/AdminQueries";
import AdminClaims from "./pages/Admin/AdminClaims";
import AdminResignations from "./pages/Admin/AdminResignations";
import AdminDeploymentGuide from "./pages/Admin/AdminDeploymentGuide";
import AdminCustomers from "./pages/Admin/AdminCustomers";

import SetPassword from "./pages/SetPassword";
import { ExEmployeeDocumentsPublic } from "./pages/HR/ExEmployeeDocumentsPublic";
import AssessmentTestPublic from "./pages/Assessment/AssessmentTestPublic";
import OfferAcceptPublic from "./pages/HR/OfferAcceptPublic";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { ForceUpdateGate } from "./mobile/updates/ForceUpdateGate";

// Initialize localStorage on app start - clear old test data
const isFirstLoad = !localStorage.getItem('_appInitialized');
if (isFirstLoad) {
  localStorage.setItem('archivedEmployees', JSON.stringify([]));
  localStorage.setItem('_appInitialized', 'true');
}

function AppRoot() {
  return (
    <UserProvider>
      <ScrollToTop />
      <NativeBackHandler />
      <Outlet />
    </UserProvider>
  );
}

export const App = () => {
  const router = createBrowserRouter([
    {
      path: "/",
      element: <AppRoot />,
      children: [
    {
      index: true,
      element: <HomePage />,
    },
    {
      path: "set-password",
      element: <SetPassword />,
    },
    {
      path: "ex-employee-documents",
      element: <ExEmployeeDocumentsPublic />,
    },
    {
      path: "assessment/:token",
      element: <AssessmentTestPublic />,
    },
    {
      path: "assessment",
      element: <AssessmentTestPublic />,
    },
    {
      path: "offer-accept",
      element: <OfferAcceptPublic />,
    },
    {
      element: <AppLayout />,
      children: [
        { path: "dashboard",                       element: <Dashboard /> },
        { path: "news-feed",                       element: <NewsFeedPage /> },
        { path: "attendance",                      element: <Attendance /> },
        { path: "attendance/change-requests",      element: <AttendanceChangeRequest /> },
        { path: "salary",                          element: <Salary /> },
        { path: "payslip",                         element: <SensitiveDataGate><Payslip /></SensitiveDataGate> },
        { path: "tax-declaration",                 element: <SensitiveDataGate><TaxDeclaration /></SensitiveDataGate> },
        { path: "tax-declaration/final-proof",     element: <SensitiveDataGate><TaxDeclarationFinalProof /></SensitiveDataGate> },
        { path: "tax-declaration/history",         element: <SensitiveDataGate><TaxDeclarationHistory /></SensitiveDataGate> },
        { path: "tax-declaration/history/:declId", element: <SensitiveDataGate><TaxDeclarationHistoryDetail /></SensitiveDataGate> },
        { path: "tax-declaration/form16",          element: <SensitiveDataGate><EmployeeForm16 /></SensitiveDataGate> },
        { path: "tax-declaration/tax-projection",  element: <SensitiveDataGate><EmployeeTaxProjection /></SensitiveDataGate> },
        { path: "leaves",                          element: <Leaves /> },
        { path: "leaves/apply",                    element: <ApplyLeavePage /> },
        { path: "leaves/comp-off",                 element: <CompOffLedger /> },
        { path: "leaves/:requestId/change",        element: <LeaveChangeRequest /> },
        { path: "leaves/:requestId",               element: <LeaveRequestDetails /> },
        { path: "profile",                         element: <Profile /> },
        { path: "settings",                        element: <Settings /> },
        { path: "downloads",                       element: <Downloads /> },
        { path: "change-password",                 element: <ChangePassword /> },
        { path: "queries",                         element: <Queries /> },
        { path: "queries/inbox",                   element: <DepartmentQueryInbox /> },
        { path: "claims",                          element: <Claims /> },
        { path: "separation",                      element: <Separation /> },
        { path: "noc-application",                 element: <NocApplication /> },
        { path: "wfh",                             element: <Wfh /> },
        { path: "wfh/:requestId/convert",          element: <WfhConvertToLeave /> },
        { path: "wfh/:requestId",                  element: <WfhRequestDetails /> },
        { path: "performance",                     element: <EmployeePerformance /> },
        { path: "holiday-calendar",                element: <HolidayCalendarUser /> },
        { path: "account",                         element: <Account /> },
        { path: "hr",                              element: <Hr /> },
        { path: "updates",                         element: <Hr /> },
        { path: "archive-employees",               element: <ArchiveEmployees /> },
        { path: "archive-employees/:adminId",      element: <ArchiveEmployeeDetails /> },
        { path: "exit-employees",                  element: <ExitEmployee /> },
        {
          path: "admin",
          element: <AdminLayout />,
          children: [
            { index: true, element: <Admin /> },
            { path: "customers", element: <AdminCustomers /> },
            { path: "deployment-guide", element: <AdminDeploymentGuide /> },
            { path: "leaves", element: <AdminLeaves /> },
            { path: "queries", element: <AdminQueries /> },
            { path: "claims", element: <AdminClaims /> },
            { path: "resignations", element: <AdminResignations /> },
          ],
        },
        { path: "manager",                         element: <Manager /> },
        { path: "manager/leaves",                  element: <ManagerLeaves /> },
        { path: "manager/wfh",                     element: <ManagerWfh /> },
        { path: "manager/resignation",             element: <ManagerResignation /> },
        { path: "manager/probation",               element: <ManagerProbation /> },
        { path: "manager/attendance",              element: <ManagerAttendance /> },
        { path: "manager/claims/:claimId",         element: <ManagerClaimDetails /> },
        { path: "manager/performance-reviews",     element: <ManagerPerformanceReviews /> },
        { path: "it",                              element: <ITPanel /> },

        // IT Sub-routes
        { path: "it/inventory/*",                  element: <InventoryDashboard /> },
        { path: "it/OpenTicket",                   element: <OpenTicket /> },
        { path: "it/ActiveDevices",                element: <ActiveDevice /> },
        { path: "it/Assets",                       element: <AssetsDashboard /> },
        { path: "it/AssetsPage/AddSoftWare",       element: <AddSoftWare /> },
        { path: "it/AssetsPage/AddEmployee",       element: <AddEmployee /> },
        { path: "it/employee/:empId",              element: <ITEmployeeDetails /> },
        { path: "it/return-requests",              element: <ReturnRequests /> },
        { path: "it/noc-requests",                 element: <ITNocRequests /> },

        // Admin Employee Management
        { path: "employees",                       element: <Employee /> },
        { path: "employee/:id",                    element: <AdminEmployeeDetails /> },
        { path: "employee/:id/punches",            element: <AdminEmployeePunches /> },
      ],
    },
      ],
    },
  ]);

  return (
    <ForceUpdateGate>
      <ToastContainer
        position="bottom-right"
        autoClose={4000}
        hideProgressBar={false}
        theme="light"
        newestOnTop
        closeOnClick
        pauseOnHover
        draggable
      />
      <RouterProvider router={router} />
    </ForceUpdateGate>
  );
};
