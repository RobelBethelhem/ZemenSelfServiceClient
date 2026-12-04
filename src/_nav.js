
import React from 'react'
import CIcon from '@coreui/icons-react'
import {
  cilBell,
  cilCalculator,
  cilCheckCircle,
  cilChartPie,
  cilCursor,
  cilDescription,
  cilDrop,
  cilLifeRing,
  cilMedicalCross,
  cilNotes,
  cilPencil,
  cilPuzzle,
  cilSpeedometer,
  cilStar,
  cilUser,
  cilUserFemale ,
  cilBuilding,
  cilWallet,
  cilBarChart
} from '@coreui/icons'
import { CNavGroup, CNavItem, CNavTitle } from '@coreui/react'
import { PAYMENT_REQUESTS, paymentRequestPath } from './views/admin/PaymentRequest/paymentRequests'


const _nav = (
  userRole,
  {
    profileIsNew = false,
    claims = { inbox: false, waiting: 0 },
    marriage = { inbox: false, waiting: 0 },
    cash = { inbox: false, waiting: 0 },
  } = {},
) => [
  {
    component: CNavItem,
    name: 'Letters',
    to: '/dashboard',
    icon: <CIcon icon={cilSpeedometer} customClassName="nav-icon" />,

  },

  // Both roles: everyone (admins included) sees their own HRIS record.
  {
    component: CNavItem,
    name: 'My Profile',
    to: '/user/profile',
    icon: <CIcon icon={cilUser} customClassName="nav-icon" />,
    // Blinks with a NEW badge until the employee has opened it once
    // (styles: components/profilePromo/profilePromo.css).
    ...(profileIsNew ? { badge: { color: 'danger', text: 'NEW' }, className: 'zb-nav-new' } : {}),
  },

  // Both roles. The inbox shows only for HR (admins), the assigned director and
  // the assigned finance staff, with the number of claims waiting for them.
  {
    component: CNavGroup,
    name: 'Medical Reimbursement',
    to: '/medical-claims',
    icon: <CIcon icon={cilMedicalCross} customClassName="nav-icon" />,
    items: [
      { component: CNavItem, name: 'My Claims', to: '/user/medical-claims' },
      ...(claims.inbox
        ? [
            {
              component: CNavItem,
              name: 'Claims Inbox',
              to: '/medical-claims/inbox',
              ...(claims.waiting ? { badge: { color: 'danger', text: String(claims.waiting) } } : {}),
            },
          ]
        : []),
      ...(userRole === 'admin'
        ? [{ component: CNavItem, name: 'Settings', to: '/admin/medical-claims/settings' }]
        : []),
    ],
  },

  // Both roles. Marriage Allowance and Cash Indemnity are live (their inboxes
  // show for HR, the approvers and finance staff, with the number waiting);
  // the others still open a "coming soon" page.
  {
    component: CNavGroup,
    name: 'Payment Request',
    to: '/payment-request',
    icon: <CIcon icon={cilWallet} customClassName="nav-icon" />,
    items: [
      ...PAYMENT_REQUESTS.filter((p) => p.live).map((p) => ({
        component: CNavItem,
        name: p.title,
        to: paymentRequestPath(p.slug),
      })),
      ...(marriage.inbox
        ? [
            {
              component: CNavItem,
              name: 'Marriage Inbox',
              to: `${paymentRequestPath('marriage-allowance')}/inbox`,
              ...(marriage.waiting
                ? { badge: { color: 'danger', text: String(marriage.waiting) } }
                : {}),
            },
          ]
        : []),
      ...(cash.inbox
        ? [
            {
              component: CNavItem,
              name: 'Cash Inbox',
              to: `${paymentRequestPath('cash-indemnity')}/inbox`,
              ...(cash.waiting ? { badge: { color: 'danger', text: String(cash.waiting) } } : {}),
            },
          ]
        : []),
      ...(userRole === 'admin'
        ? [
            {
              component: CNavItem,
              name: 'Marriage Settings',
              to: '/admin/payment-request/marriage-allowance/settings',
            },
            {
              component: CNavItem,
              name: 'Cash Settings',
              to: '/admin/payment-request/cash-indemnity/settings',
            },
          ]
        : []),
      ...PAYMENT_REQUESTS.filter((p) => !p.live).map((p) => ({
        component: CNavItem,
        name: p.title,
        to: paymentRequestPath(p.slug),
        badge: { color: 'warning', text: 'SOON', className: 'zb-nav-badge-sm' },
      })),
    ],
  },

  ...(userRole === 'user' ? [
    {
      component: CNavItem,
      name: 'Announcements',
      to: '/user/announcements',
      icon: <CIcon icon={cilBell} customClassName="nav-icon" />,
    },
    {
      component: CNavItem,
      name: 'Salary Increment & Bonus',
      to: '/user/salary-increment',
      icon: <CIcon icon={cilCalculator} customClassName="nav-icon" />,
    },
    {
      component: CNavGroup,
      name: 'Exit Clearance',
      to: '/clearance',
      icon: <CIcon icon={cilCheckCircle} customClassName="nav-icon" />,
      items: [
        { component: CNavItem, name: 'My Clearance', to: '/user/clearance' },
        { component: CNavItem, name: 'Clearance Inbox', to: '/clearance/inbox' },
        { component: CNavItem, name: 'My Team', to: '/clearance/my-unit' },
      { component: CNavItem, name: 'Delegations', to: '/clearance/delegate' },
        { component: CNavItem, name: 'Delegate', to: '/clearance/delegate' },
      ],
    },
    {
      component: CNavTitle,
      name: 'User',
    },

    {
      component: CNavGroup,
      name: 'User',
      to: '/user',
      icon: <CIcon icon={cilUserFemale} customClassName="nav-icon" />,
      items: [ 
        {
          component: CNavItem,
          name: 'My Request',
          to: '/admin/candidate'
        },
        // {
        //   component: CNavItem,
        //   name: 'Vote',
        //   to: '/admin/vote'
        // },
        // {
        //   component: CNavItem,
        //   name: 'Game',
        //   to: '/admin/Game'
        // },
         {
          component: CNavItem,
          name: 'Notification Settings',
          to: '/settings/notifications',
          icon: <CIcon icon={cilBell} customClassName="nav-icon" />,
        }

      ],
    },


  ] : []),





  ...(userRole === 'admin' ? [
  {
    component: CNavTitle,
    name: 'Admin',
  },



  {
    component: CNavGroup,
    name: 'Admin',
    to: '/admin',
    icon: <CIcon icon={cilUserFemale} customClassName="nav-icon" />,
    items: [

      // {
      //   component: CNavItem,
      //   name: 'Bingo',
      //   to: '/admin/bingo'
      // },
      
        {
          component: CNavItem,
          name: 'Employee',
          to: '/admin/employee'
        },
       
        {
          component: CNavItem,
          name: 'Approval',
          to: '/admin/approval'
        },
        {
          component: CNavItem,
          name: 'My Request',
          to: '/admin/candidate'
        },

        {
          component: CNavItem,
          name: 'Medical Providers',
          to: '/admin/medical-providers',
          icon: <CIcon icon={cilBuilding} customClassName="nav-icon" />,
        },
        // {
        //   component: CNavItem,
        //   name: 'GoldDigger',
        //   to: '/admin/golddigger'
        // },
        // {
        //   component: CNavItem,
        //   name: 'GoldDiggerMul',
        //   to: '/admin/golddiggermul'
        // },
        // {
        //   component: CNavItem,
        //   name: 'BingoTv',
        //   to: '/admin/bingotv'
        // },

        // {
        //   component: CNavItem,
        //   name: 'Dama',
        //   to: '/admin/vote'
        // },
        // {
        //   component: CNavItem,
        //   name: 'VoteStastics',
        //   to: '/admin/vote_stastics'
        // },
        // {
        //   component: CNavItem,
        //   name: 'Game',
        //   to: '/admin/Game'
        // },

        {
          component: CNavItem,
          name: 'Dashborad',
          to: '/admin/dashboard'
        },

         {
          component: CNavItem,
          name: 'Notification Settings',
          to: '/settings/notifications',
          icon: <CIcon icon={cilBell} customClassName="nav-icon" />,
        }

       
        // {
        //   component: CNavItem,
        //   name: 'Chat',
        //   to: '/admin/chat'
        // },

  
       

        
        // {
        //   component: CNavItem,
        //   name: 'KPI_For_Site_Manger',
        //   to: '/admin/kpiForSitemanager'
        // },
       
        // { 
        //   component: CNavItem,
        //   name: 'Customer',
        //   to: '/admin/customer',
        // },

        // { 
        //   component: CNavItem,
        //   name: 'Place',
        //   to: '/admin/place',
        // },
        // { 
        //   component: CNavItem,
        //   name: 'Site',
        //   to: '/admin/site',
        // },

        // { 
        //   component: CNavItem,
        //   name: 'Building',
        //   to: '/admin/building',
        // },
        // { 
        //   component: CNavItem,
        //   name: 'Floor',
        //   to: '/admin/floor',
        // },
        // { 
        //   component: CNavItem,
        //   name: 'Room',
        //   to: '/admin/room',
        // },

        // { 
        //   component: CNavItem,
        //   name: 'Aggrement',
        //   to: '/admin/aggrement',
        // },

        // { 
        //   component: CNavGroup,
        //   name: 'Set Price ',
        //   to: '/admin/price',
        //   icon: <CIcon icon={cilUserFemale} customClassName="nav-icon" />,
        //   items: [
        //     { 
        //       component: CNavItem,
        //       name: 'Price_Per_Place',
        //       to: '/admin/price/price_per_place',
        //     },
        //     { 
        //       component: CNavItem,
        //       name: 'Price_Per_Site',
        //       to: '/admin/price/price_per_site',
        //     },
        //     { 
        //       component: CNavItem,
        //       name: 'Price_Per_Building',
        //       to: '/admin/price/price_per_building',
        //     },
        //     { 
        //       component: CNavItem,
        //       name: 'Price_Per_Floor',
        //       to: '/admin/price/price_per_floor',
        //     },
        //     { 
        //       component: CNavItem,
        //       name: 'Price_Per_Room',
        //       to: '/admin/price/price_per_room',
        //     },
          // ]
        // },
       

     
      
    ],
  },

  {
    component: CNavGroup,
    name: 'Salary Increment & Bonus',
    to: '/admin/salary-increment',
    icon: <CIcon icon={cilCalculator} customClassName="nav-icon" />,
    items: [
      {
        component: CNavItem,
        name: 'My Letter',
        to: '/user/salary-increment'
      },
      {
        component: CNavItem,
        name: 'Commitment Period',
        to: '/admin/salary-increment/period'
      },
      {
        component: CNavItem,
        name: 'Import Workbook',
        to: '/admin/salary-increment/import'
      },
      {
        component: CNavItem,
        name: 'All Letters',
        to: '/admin/salary-increment/list'
      },
      {
        component: CNavItem,
        name: 'Analytics',
        to: '/admin/salary-increment/analytics'
      },
    ],
  },

  {
    component: CNavGroup,
    name: 'Exit Clearance',
    to: '/admin/clearance',
    icon: <CIcon icon={cilCheckCircle} customClassName="nav-icon" />,
    items: [
      { component: CNavItem, name: 'My Clearance', to: '/user/clearance' },
      { component: CNavItem, name: 'Inbox', to: '/clearance/inbox' },
      { component: CNavItem, name: 'My Team', to: '/clearance/my-unit' },
      { component: CNavItem, name: 'Open Signatories', to: '/admin/clearance/open' },
      { component: CNavItem, name: 'All Clearances', to: '/admin/clearance/list' },
      { component: CNavItem, name: 'Record a Departure', to: '/admin/clearance/new' },
      { component: CNavItem, name: 'Units & Heads', to: '/admin/clearance/units' },
      { component: CNavItem, name: 'Form Template', to: '/admin/clearance/template' },
      { component: CNavItem, name: 'Settings', to: '/admin/clearance/settings' },
    ],
  },

  {
    component: CNavGroup,
    name: 'HRIS Reports',
    to: '/admin/hris-reports',
    icon: <CIcon icon={cilChartPie} customClassName="nav-icon" />,
    items: [
      {
        component: CNavItem,
        name: 'Report Explorer',
        to: '/admin/hris-reports'
      },
      {
        component: CNavItem,
        name: 'Standard Reports',
        to: '/admin/hris-reports/standard'
      },
    ],
  },

  {
    component: CNavGroup,
    name: 'Announcements',
    to: '/admin/announcements',
    icon: <CIcon icon={cilBell} customClassName="nav-icon" />,
    items: [
      {
        component: CNavItem,
        name: 'My Announcements',
        to: '/user/announcements'
      },
      {
        component: CNavItem,
        name: 'Manage',
        to: '/admin/announcements'
      },
      {
        component: CNavItem,
        name: 'New Announcement',
        to: '/admin/announcements/new'
      },
      {
        component: CNavItem,
        name: 'Categories',
        to: '/admin/announcements/categories'
      },
    ],
  },

  {
    component: CNavItem,
    name: 'FAQ',
    to: '/admin/faq',
    icon: <CIcon icon={cilLifeRing} customClassName="nav-icon" />,
  },

  {
    component: CNavItem,
    name: 'Profile Analytics',
    to: '/admin/profile-analytics',
    icon: <CIcon icon={cilChartPie} customClassName="nav-icon" />,
  },

  {
    component: CNavItem,
    name: 'FAQ Analytics',
    to: '/admin/faq-analytics',
    icon: <CIcon icon={cilBarChart} customClassName="nav-icon" />,
  },

  {
    component: CNavGroup,
    name: 'Service Rating',
    to: '/admin/service-rating',
    icon: <CIcon icon={cilStar} customClassName="nav-icon" />,
    items: [
      {
        component: CNavItem,
        name: 'Results',
        to: '/admin/service-rating'
      },
      {
        component: CNavItem,
        name: 'Rating Policy',
        to: '/admin/service-rating/policy'
      },
    ],
  },

] : []),









  // {
  //   component: CNavTitle,
  //   name: 'Theme',
  // },
  // {
  //   component: CNavItem,
  //   name: 'Colors',
  //   to: '/theme/colors',
  //   icon: <CIcon icon={cilDrop} customClassName="nav-icon" />,
  // },
  // {
  //   component: CNavItem,
  //   name: 'Typography',
  //   to: '/theme/typography',
  //   icon: <CIcon icon={cilPencil} customClassName="nav-icon" />,
  // },
  // {
  //   component: CNavTitle,
  //   name: 'Components',
  // },
  // {
  //   component: CNavGroup,
  //   name: 'Base',
  //   to: '/base',
  //   icon: <CIcon icon={cilPuzzle} customClassName="nav-icon" />,
  //   items: [
  //     ...(userRole === 'admin' ? [
  //       { 
  //         component: CNavItem,
  //         name: 'AdminPage',
  //         to: '/base/adminPage',
  //       },
  //     ] : []),

  //     ...(userRole === 'branch' ? [
  //       { 
  //         component: CNavItem,
  //         name: 'AdvancedTables',
  //         to: '/base/advanceTable',
  //       },
  //     ] : []),



  //     { 
  //       component: CNavItem,
  //       name: 'UserManagement',
  //       to: '/base/userManagements',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Accordion',
  //       to: '/base/accordion',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Breadcrumb',
  //       to: '/base/breadcrumbs',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Cards',
  //       to: '/base/cards',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Carousel',
  //       to: '/base/carousels',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Collapse',
  //       to: '/base/collapses',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'List group',
  //       to: '/base/list-groups',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Navs & Tabs',
  //       to: '/base/navs',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Pagination',
  //       to: '/base/paginations',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Placeholders',
  //       to: '/base/placeholders',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Popovers',
  //       to: '/base/popovers',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Progress',
  //       to: '/base/progress',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Spinners',
  //       to: '/base/spinners',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Tables',
  //       to: '/base/tables',
  //     },
     
  //     // {
  //     //   component: CNavItem,
  //     //   name: 'AdvancedTables',
  //     //   to: '/base/advanceTable',
  //     // },
  //     {
  //       component: CNavItem,
  //       name: 'Tabs',
  //       to: '/base/tabs',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Tooltips',
  //       to: '/base/tooltips',
  //     },
  //   ],
  // },
  // {
  //   component: CNavGroup,
  //   name: 'Buttons',
  //   to: '/buttons',
  //   icon: <CIcon icon={cilCursor} customClassName="nav-icon" />,
  //   items: [
  //     {
  //       component: CNavItem,
  //       name: 'Buttons',
  //       to: '/buttons/buttons',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Buttons groups',
  //       to: '/buttons/button-groups',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Dropdowns',
  //       to: '/buttons/dropdowns',
  //     },
  //   ],
  // },
  // {
  //   component: CNavGroup,
  //   name: 'Forms',
  //   icon: <CIcon icon={cilNotes} customClassName="nav-icon" />,
  //   items: [
  //     {
  //       component: CNavItem,
  //       name: 'Form Control',
  //       to: '/forms/form-control',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Select',
  //       to: '/forms/select',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Checks & Radios',
  //       to: '/forms/checks-radios',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Range',
  //       to: '/forms/range',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Input Group',
  //       to: '/forms/input-group',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Floating Labels',
  //       to: '/forms/floating-labels',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Layout',
  //       to: '/forms/layout',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Validation',
  //       to: '/forms/validation',
  //     },
  //   ],
  // },
  // {
  //   component: CNavItem,
  //   name: 'Charts',
  //   to: '/charts',
  //   icon: <CIcon icon={cilChartPie} customClassName="nav-icon" />,
  // },
  // {
  //   component: CNavGroup,
  //   name: 'Icons',
  //   icon: <CIcon icon={cilStar} customClassName="nav-icon" />,
  //   items: [
  //     {
  //       component: CNavItem,
  //       name: 'CoreUI Free',
  //       to: '/icons/coreui-icons',
  //       badge: {
  //         color: 'success',
  //         text: 'NEW',
  //       },
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'CoreUI Flags',
  //       to: '/icons/flags',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'CoreUI Brands',
  //       to: '/icons/brands',
  //     },
  //   ],
  // },
  // {
  //   component: CNavGroup,
  //   name: 'Notifications',
  //   icon: <CIcon icon={cilBell} customClassName="nav-icon" />,
  //   items: [
  //     {
  //       component: CNavItem,
  //       name: 'Alerts',
  //       to: '/notifications/alerts',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Badges',
  //       to: '/notifications/badges',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Modal',
  //       to: '/notifications/modals',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Toasts',
  //       to: '/notifications/toasts',
  //     },
  //   ],
  // },
  // {
  //   component: CNavItem,
  //   name: 'Widgets',
  //   to: '/widgets',
  //   icon: <CIcon icon={cilCalculator} customClassName="nav-icon" />,
  //   badge: {
  //     color: 'info',
  //     text: 'NEW',
  //   },
  // },
  // {
  //   component: CNavTitle,
  //   name: 'Extras',
  // },
  // {
  //   component: CNavGroup,
  //   name: 'Pages',
  //   icon: <CIcon icon={cilStar} customClassName="nav-icon" />,
  //   items: [
  //     {
  //       component: CNavItem,
  //       name: 'Login',
  //       to: '/login',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Register',
  //       to: '/register',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Error 404',
  //       to: '/404',
  //     },
  //     {
  //       component: CNavItem,
  //       name: 'Error 500',
  //       to: '/500',
  //     },
  //   ],
  // },
  // {
  //   component: CNavItem,
  //   name: 'Docs',
  //   href: 'https://coreui.io/react/docs/templates/installation/',
  //   icon: <CIcon icon={cilDescription} customClassName="nav-icon" />,
  // },
]

export default _nav
