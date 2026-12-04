import React from 'react'
import { useSelector, useDispatch } from 'react-redux'

import {
  CCloseButton,
  CSidebar,
  CSidebarBrand,
  CSidebarFooter,
  CSidebarHeader,
  CSidebarToggler,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'

import { CImage } from '@coreui/react';

import { AppSidebarNav } from './AppSidebarNav'

import { logo } from 'src/assets/brand/logo'

// sidebar nav config
import _nav  from '../_nav'
import { useProfileIsNew } from './ProfilePromo'
import { claimNavFor, useClaimContext } from '../views/admin/MedicalClaim/claimContext'
import { maNavFor, useMaContext } from '../views/admin/MarriageAllowance/maContext'
import { ciNavFor, useCiContext } from '../views/admin/CashIndemnity/ciContext'

const AppSidebar = () => {
  const dispatch = useDispatch()
  const unfoldable = useSelector((state) => state.sidebarUnfoldable)
  const sidebarShow = useSelector((state) => state.sidebarShow)
  const userRole = useSelector((state) => state.user.role)
  // My Profile blinks with a NEW badge until this employee has opened it once.
  const profileIsNew = useProfileIsNew()

  // Medical Reimbursement inbox link + waiting count for HR, director, finance.
  const claims = claimNavFor(useClaimContext())
  // Marriage allowance inbox link + waiting count for HR, approvers, finance.
  const marriage = maNavFor(useMaContext())
  const cash = ciNavFor(useCiContext())

  const navigation = _nav(userRole, { profileIsNew, claims, marriage, cash })

  return (
    <CSidebar
      className="border-end"
      colorScheme="dark"
      position="fixed"
      unfoldable={unfoldable}
      visible={sidebarShow}
      onVisibleChange={(visible) => {
        dispatch({ type: 'set', sidebarShow: visible })
      }}
    >
      <CSidebarHeader className="border-bottom">
        <CSidebarBrand to="/">
        <CImage
        customClassName="sidebar-brand-full"
        src= { logo }
        height={80}
      />
        </CSidebarBrand>
        <CCloseButton
          className="d-lg-none"
          dark
          onClick={() => dispatch({ type: 'set', sidebarShow: false })}
        />
      </CSidebarHeader>
      <AppSidebarNav items={navigation} />
      <CSidebarFooter className="border-top d-none d-lg-flex">
        <CSidebarToggler
          onClick={() => dispatch({ type: 'set', sidebarUnfoldable: !unfoldable })}
        />
      </CSidebarFooter>
    </CSidebar>
  )
}

export default React.memo(AppSidebar)
