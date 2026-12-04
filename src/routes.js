import { element } from 'prop-types'
import React from 'react'

import PrivateRoute from './privateRoute'
import { roles } from './views/admin/System_User_Management/fetchedRole'
import { PAYMENT_REQUESTS, paymentRequestPath } from './views/admin/PaymentRequest/paymentRequests'

const Dashboard = React.lazy(() => import('./views/admin/dashbord/dashbord'))

// admin
const Candidate = React.lazy(() => import('./views/admin/Candidate/candidate'));
const Vote = React.lazy(()=> import('./views/admin/Vote/vote'));
const VoteStastics = React.lazy(()=> import('./views/admin/Vote_Stastics/vote_stastics'));
const Game = React.lazy(()=> import('./views/admin/Game/game'));
const Dashborad = React.lazy(()=> import('./views/admin/dashbord/dashbord'));
const Chat = React.lazy(()=> import('./views/admin/Chat/chat'));

//Serve service Request Form
const ExperienceLetter = React.lazy(()=> import('./views/admin/Experiance_Letter/Experiance_Letter'));
const LetterOfEmbassy = React.lazy(()=> import('./views/admin/Letter_Of_Embassy/Letter_Of_Embassy'));
const GuarantyLetter = React.lazy(()=> import('./views/admin/Guaranty_Letter/Guaranty_Letter'));
const SupportiveLetter = React.lazy(()=> import('./views/admin/Supportive_Letter/SupportiveLetterEnglish'))
const SupportiveLetterAmharic = React.lazy(()=> import('./views/admin/Supportive_Letter/SupportiveLetterAmharic'))
const SupportiveAmharic = React.lazy(()=> import('./views/admin/Letters/Supportive_Amharic_v1'))
const Approval = React.lazy(()=> import("./views/admin/Approval/approval"));
const MedicalLetter = React.lazy(()=> import('./views/admin/Letters/Medical'));

const Supportive = React.lazy(()=> import('./views/admin/Letters/Supportive'))
const Medical = React.lazy(()=> import('./views/admin/Medical/MedicalLetter'))
const Guaranty = React.lazy(()=> import('./views/admin/Letters/Guarenty'))
const Experiance = React.lazy(()=> import('./views/admin/Letters/Experiance'));
const Embassy = React.lazy(()=> import('./views/admin/Letters/Embassy'));
const BingoGame = React.lazy(()=> import('./views/admin/BingoGame/Bingo_Game_Mobile'));

const BingoTv = React.lazy(()=> import('./views/admin/BingoTv/BingoTv'));
const GoldDiggerGame = React.lazy(()=> import('./views/admin/GoldDiggerGame/GoldDiggerGame'));
const GoldDiggerMulGame = React.lazy(()=> import('./views/admin/GoldDiggerMulGame/GoldDiggerMulGame'));
const NotificationSettings = React.lazy(()=> import('./views/NotificationSettings'));

const System_User_Management = React.lazy(() => import('./views/admin/System_User_Management/systemUserManagement'))
const MedicalProvider = React.lazy(() => import('./views/admin/MedicalProvider/MedicalProvider'));

// Salary Increment & Bonus — independent module (does not share code with other letters).
const SalaryIncrementImport = React.lazy(() => import('./views/admin/SalaryIncrement/SalaryIncrementImport'));
const SalaryIncrementUserPage = React.lazy(() => import('./views/admin/SalaryIncrement/SalaryIncrementUserPage'));
const SalaryIncrementList = React.lazy(() => import('./views/admin/SalaryIncrement/SalaryIncrementList'));
const SalaryIncrementPeriod = React.lazy(() => import('./views/admin/SalaryIncrement/SalaryIncrementPeriod'));
const SalaryIncrementAnalytics = React.lazy(() => import('./views/admin/SalaryIncrement/SalaryIncrementAnalytics'));

// --- Exit clearance — independent module (does not share code with other letters) ---
const ClearanceUserPage = React.lazy(() => import('./views/admin/Clearance/ClearanceUserPage'))
const ClearanceInbox = React.lazy(() => import('./views/admin/Clearance/ClearanceInbox'))
const ClearanceMyUnit = React.lazy(() => import('./views/admin/Clearance/ClearanceMyUnit'))
const ClearanceList = React.lazy(() => import('./views/admin/Clearance/ClearanceList'))
const ClearanceInitiate = React.lazy(() => import('./views/admin/Clearance/ClearanceInitiate'))
const ClearanceUnits = React.lazy(() => import('./views/admin/Clearance/ClearanceUnits'))
const ClearanceTemplate = React.lazy(() => import('./views/admin/Clearance/ClearanceTemplate'))
const ClearanceSettings = React.lazy(() => import('./views/admin/Clearance/ClearanceSettings'))
const ClearanceOpenSignatory = React.lazy(() => import('./views/admin/Clearance/ClearanceOpenSignatory'))
const ClearanceDelegate = React.lazy(() => import('./views/admin/Clearance/ClearanceDelegate'))
const GuarantyRelease = React.lazy(() => import('./views/admin/Letters/GuarantyRelease'))

// --- Service rating (survey gate on letter print/download) -----------------
const ServiceRatingDashboard = React.lazy(() => import('./views/admin/ServiceRating/ServiceRatingDashboard'));
const ServiceRatingPolicy = React.lazy(() => import('./views/admin/ServiceRating/ServiceRatingPolicy'));

// --- Announcements ---------------------------------------------------------
const AnnouncementFeedPage = React.lazy(() => import('./views/admin/Announcement/AnnouncementFeedPage'));
const AnnouncementList = React.lazy(() => import('./views/admin/Announcement/AnnouncementList'));
const AnnouncementBuilder = React.lazy(() => import('./views/admin/Announcement/AnnouncementBuilder'));
const AnnouncementCategories = React.lazy(() => import('./views/admin/Announcement/AnnouncementCategories'));

// --- Frequently Asked Questions (floating help button) ---------------------
const FaqManager = React.lazy(() => import('./views/admin/Faq/FaqManager'));

// --- My Profile (own HRIS record) -------------------------------------------
const MyProfile = React.lazy(() => import('./views/admin/Profile/MyProfile'));
const ProfileAnalytics = React.lazy(() => import('./views/admin/Profile/ProfileAnalytics'));

// --- Medical Reimbursement (cash-back claims) --------------------------------
const MedicalClaimUserPage = React.lazy(() => import('./views/admin/MedicalClaim/MedicalClaimUserPage'));
const MedicalClaimInbox = React.lazy(() => import('./views/admin/MedicalClaim/MedicalClaimInbox'));
const MedicalClaimSettings = React.lazy(() => import('./views/admin/MedicalClaim/MedicalClaimSettings'));

// --- Payment Request ("coming soon" pages until each one is built) ---------
const PaymentRequestComingSoon = React.lazy(
  () => import('./views/admin/PaymentRequest/PaymentRequestComingSoon'),
)
const MarriageAllowanceUserPage = React.lazy(
  () => import('./views/admin/MarriageAllowance/MarriageAllowanceUserPage'),
)
const MarriageAllowanceInbox = React.lazy(
  () => import('./views/admin/MarriageAllowance/MarriageAllowanceInbox'),
)
const MarriageAllowanceSettings = React.lazy(
  () => import('./views/admin/MarriageAllowance/MarriageAllowanceSettings'),
)
const CashIndemnityUserPage = React.lazy(
  () => import('./views/admin/CashIndemnity/CashIndemnityUserPage'),
)
const CashIndemnityInbox = React.lazy(
  () => import('./views/admin/CashIndemnity/CashIndemnityInbox'),
)
const CashIndemnitySettings = React.lazy(
  () => import('./views/admin/CashIndemnity/CashIndemnitySettings'),
)

// --- FAQ / Ask AI usage --------------------------------------------------
const FaqAnalytics = React.lazy(() => import('./views/admin/FaqAnalytics/FaqAnalytics'))

// --- HRIS reporting --------------------------------------------------------
const HrisExplorer = React.lazy(() => import('./views/admin/HrisReport/HrisExplorer'));
const HrisStandardReports = React.lazy(() => import('./views/admin/HrisReport/HrisStandardReports'));
const routes = [
  { path: '/', exact: true, name: 'Home' },
  { path: '/dashboard', name: 'Chat', element: Chat },

  // admin component
  {
    path: '/admin/employee',
    name: 'Employee',
    element: System_User_Management,
    roles: ['admin']
  },
  {
    path: '/settings/notifications',
    name: 'Notification Settings',
    element: NotificationSettings,
    roles: ['admin', 'user']
  }, // <-- ADDED MISSING COMMA HERE
  {
    path: '/admin/medical-providers',
    name: 'Medical Providers',
    element: MedicalProvider,
    roles: ['admin']
  },
  {
    path: '/admin/golddigger',
    name: 'GoldDigger',
    element: GoldDiggerGame,
    roles: ['admin']
  },

  {
    path: '/user/medical',
    name: 'Medical',
    element: Medical,
    roles: ['admin', 'user']
  },
  {
    path: '/admin/golddiggermul',
    name: 'GoldDiggerMul',
    element: GoldDiggerMulGame,
    roles: ['admin']
  },
  {
    path: '/admin/bingotv',
    name: 'BingoTv',
    element: BingoTv,
    roles: ['admin']
  },
  {
    path: '/admin/bingo',
    name: 'Bingo',
    element: BingoGame,
    roles: ['admin', 'user']
  },
  {
     path: '/admin/supportive',
    name: 'Supportive',
    element: Supportive,
    roles: ['admin', 'user']
  },
  {
    path: '/admin/experiance',
   name: 'Experiance',
   element: Experiance,
   roles: ['admin', 'user']
 },

  {
    path: '/admin/embassy',
   name: 'Embassy',
   element: Embassy,
   roles: ['admin', 'user']
 },


  {
    path: '/admin/guaranty',
   name: 'Guaranty',
   element: Guaranty,
   roles: ['admin', 'user']
 },
  {
    path: '/admin/approval',
    name: 'Approval',
    element: Approval,
    roles: ['admin']
  },
  {
    path: '/user/experiance',
    name: 'Experiance',
    element: ExperienceLetter,
    roles: ['admin', 'user']
  },
  {
    path: '/user/embassy',
    name: 'Embassy',
    element: LetterOfEmbassy,
    roles: ['admin', 'user']
  },
  {
    path: '/user/guaranty',
    name: 'Guaranty',
    element: GuarantyLetter,
    roles: ['admin', 'user']
  },
  {
    path: '/user/supportive',
    name: 'Supportive',
    element: SupportiveLetter,
    roles: ['admin', 'user']
  },

  {
    path: '/admin/supportive-am',
   name: 'SupportiveAmharic',
   element: SupportiveAmharic,
   roles: ['admin', 'user']
   
 },

   {
    path: '/user/supportive-am',
    name: 'SupportiveAmharic',
    element: SupportiveLetterAmharic,
    roles: ['admin', 'user']
  },


  {
    path: '/admin/candidate',
    name: 'Candidate',
    element: Candidate,
    roles: ['admin', 'user']
  },
  {
    path: '/admin/vote',
    name: 'Vote',
    element: Vote,
    roles: ['admin','user']
  },
  {
    path: '/admin/vote_stastics',
    name: 'VoteStastics',
    element: VoteStastics,
    roles: ['admin']
  },
  {
    path: '/admin/Game',
    name: 'Game',
    element: Game,
    roles: ['admin','user']
  },

  {
    path: '/admin/medical',
    name: 'MedicalLetter',
    element: MedicalLetter,
    roles: ['admin','user']
  },

  {
    path: '/admin/dashboard',
    name: 'Dashborad',
    element: Dashborad,
    roles: ['admin']
  },
  {
    path: '/admin/chat',
    name: 'Chat',
    element: Chat,
    roles: ['admin']
  },

  // ============================================================
  // Salary Increment & Bonus — additive, independent route.
  // Removing the two SalaryIncrement entries above and below restores
  // the previous behavior 1:1.
  // ============================================================
  {
    path: '/admin/salary-increment/import',
    name: 'SalaryIncrementImport',
    element: SalaryIncrementImport,
    roles: ['admin']
  },
  {
    path: '/user/salary-increment',
    name: 'SalaryIncrementUser',
    element: SalaryIncrementUserPage,
    roles: ['admin', 'user']
  },
  {
    path: '/admin/salary-increment/list',
    name: 'SalaryIncrementList',
    element: SalaryIncrementList,
    roles: ['admin']
  },
  {
    path: '/admin/salary-increment/period',
    name: 'SalaryIncrementPeriod',
    element: SalaryIncrementPeriod,
    roles: ['admin']
  },
  {
    path: '/admin/salary-increment/analytics',
    name: 'SalaryIncrementAnalytics',
    element: SalaryIncrementAnalytics,
    roles: ['admin']
  },

  // --- Service rating ------------------------------------------------------
  {
    path: '/admin/service-rating',
    name: 'ServiceRating',
    element: ServiceRatingDashboard,
    roles: ['admin']
  },
  {
    path: '/admin/service-rating/policy',
    name: 'ServiceRatingPolicy',
    element: ServiceRatingPolicy,
    roles: ['admin']
  },

  // --- Announcements -------------------------------------------------------
  {
    path: '/user/announcements',
    name: 'Announcements',
    element: AnnouncementFeedPage,
    roles: ['admin', 'user']
  },
  {
    path: '/admin/announcements',
    name: 'ManageAnnouncements',
    element: AnnouncementList,
    roles: ['admin']
  },
  {
    path: '/admin/announcements/new',
    name: 'NewAnnouncement',
    element: AnnouncementBuilder,
    roles: ['admin']
  },
  {
    path: '/admin/announcements/edit',
    name: 'EditAnnouncement',
    element: AnnouncementBuilder,
    roles: ['admin']
  },
  {
    path: '/admin/announcements/categories',
    name: 'AnnouncementCategories',
    element: AnnouncementCategories,
    roles: ['admin']
  },

  // --- My Profile ----------------------------------------------------------
  {
    path: '/user/profile',
    name: 'My Profile',
    element: MyProfile,
    roles: ['admin', 'user']
  },
  {
    path: '/admin/profile-analytics',
    name: 'Profile Analytics',
    element: ProfileAnalytics,
    roles: ['admin']
  },
  {
    path: '/admin/faq-analytics',
    name: 'FAQ Analytics',
    element: FaqAnalytics,
    roles: ['admin']
  },

  // --- Medical Reimbursement -------------------------------------------------
  // The inbox is open to both roles: the backend decides who is HR, director
  // or finance.
  {
    path: '/user/medical-claims',
    name: 'Medical Reimbursement',
    element: MedicalClaimUserPage,
    roles: ['admin', 'user']
  },
  {
    path: '/medical-claims/inbox',
    name: 'Claims Inbox',
    element: MedicalClaimInbox,
    roles: ['admin', 'user']
  },
  {
    path: '/admin/medical-claims/settings',
    name: 'Medical Reimbursement Settings',
    element: MedicalClaimSettings,
    roles: ['admin']
  },

  // --- Payment Request -------------------------------------------------------
  // Marriage Allowance and Cash Indemnity are live; Cost Sharing and Funeral
  // Expense open a "coming soon" page until their forms are built.
  ...PAYMENT_REQUESTS.filter((p) => !p.live).map((p) => ({
    path: paymentRequestPath(p.slug),
    name: p.title,
    element: PaymentRequestComingSoon,
    roles: ['admin', 'user'],
  })),
  {
    path: paymentRequestPath('marriage-allowance'),
    name: 'Marriage Allowance',
    element: MarriageAllowanceUserPage,
    roles: ['admin', 'user'],
  },
  // Open to both roles: the backend decides who is HR, approver or finance.
  {
    path: `${paymentRequestPath('marriage-allowance')}/inbox`,
    name: 'Marriage Allowance Inbox',
    element: MarriageAllowanceInbox,
    roles: ['admin', 'user'],
  },
  {
    path: '/admin/payment-request/marriage-allowance/settings',
    name: 'Marriage Allowance Settings',
    element: MarriageAllowanceSettings,
    roles: ['admin'],
  },
  {
    path: paymentRequestPath('cash-indemnity'),
    name: 'Cash Indemnity',
    element: CashIndemnityUserPage,
    roles: ['admin', 'user'],
  },
  // Open to both roles: the backend decides who is HR, approver or finance.
  {
    path: `${paymentRequestPath('cash-indemnity')}/inbox`,
    name: 'Cash Indemnity Inbox',
    element: CashIndemnityInbox,
    roles: ['admin', 'user'],
  },
  {
    path: '/admin/payment-request/cash-indemnity/settings',
    name: 'Cash Indemnity Settings',
    element: CashIndemnitySettings,
    roles: ['admin'],
  },

  // --- Frequently Asked Questions ------------------------------------------
  {
    path: '/admin/faq',
    name: 'FAQ',
    element: FaqManager,
    roles: ['admin']
  },

  // --- HRIS reporting ------------------------------------------------------
  {
    path: '/admin/hris-reports',
    name: 'HrisReports',
    element: HrisExplorer,
    roles: ['admin']
  },
  {
    path: '/admin/hris-reports/standard',
    name: 'HrisStandardReports',
    element: HrisStandardReports,
    roles: ['admin']
  },

  // --- Exit clearance ---------------------------------------------------------
  // Additive. Removing these entries and the lazy imports above restores the
  // previous routing 1:1.
  {
    path: '/user/clearance',
    name: 'ClearanceUser',
    element: ClearanceUserPage,
    roles: ['admin', 'user']
  },
  {
    path: '/clearance/inbox',
    name: 'ClearanceInbox',
    element: ClearanceInbox,
    roles: ['admin', 'user']
  },
  {
    path: '/clearance/my-unit',
    name: 'ClearanceMyUnit',
    element: ClearanceMyUnit,
    roles: ['admin', 'user']
  },
  {
    path: '/admin/clearance/list',
    name: 'ClearanceList',
    element: ClearanceList,
    roles: ['admin']
  },
  {
    path: '/admin/clearance/new',
    name: 'ClearanceInitiate',
    element: ClearanceInitiate,
    roles: ['admin']
  },
  {
    path: '/admin/clearance/units',
    name: 'ClearanceUnits',
    element: ClearanceUnits,
    roles: ['admin']
  },
  {
    path: '/admin/clearance/template',
    name: 'ClearanceTemplate',
    element: ClearanceTemplate,
    roles: ['admin']
  },
  {
    path: '/admin/clearance/settings',
    name: 'ClearanceSettings',
    element: ClearanceSettings,
    roles: ['admin']
  },
  {
    path: '/admin/clearance/open',
    name: 'ClearanceOpenSignatory',
    element: ClearanceOpenSignatory,
    roles: ['admin']
  },
  {
    path: '/clearance/delegate',
    name: 'ClearanceDelegate',
    element: ClearanceDelegate,
    roles: ['admin', 'user']
  },
  {
    path: '/admin/guaranty-release/:id',
    name: 'GuarantyRelease',
    element: GuarantyRelease,
    roles: ['admin'],
  },
]

export default routes
