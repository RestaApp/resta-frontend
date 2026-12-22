import { memo, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { OnboardingStepLayout } from './components/OnboardingStepLayout'
import { RoleCard } from './components/RoleCard'
import { ErrorModal } from '@/components/ui/error-modal'
import { ErrorState } from '@/components/ui/states'

import { EmployeeSubRoleSelector } from './components/subroles/EmployeeSubRoleSelector'
import { SupplierCategorySelector } from './components/subroles/SupplierCategorySelector'
import { RestaurantFormatSelector } from './components/subroles/RestaurantFormatSelector'
import { LoadingPage } from '@/components/ui/LoadingPage'
import { TelegramConfirmStep } from './components/TelegramConfirmStep'
import { OnboardingBottomCta, ONBOARDING_BOTTOM_CTA_SPACE } from './components/OnboardingBottomCta'
import { RegistrationCompleteOverlay } from './components/RegistrationCompleteOverlay'

import { useRoleSelector } from '../model/useRoleSelector'
import type { UiRole } from '@/shared/types/roles.types'
import { setupTelegramBackButton } from '@/shared/utils/telegram'

interface RoleSelectorProps {
  onSelectRole: (role: UiRole) => void
}

export const RoleSelector = memo(function RoleSelector({ onSelectRole }: RoleSelectorProps) {
  const { t } = useTranslation()
  const vm = useRoleSelector({ onSelectRole })
  const canGoBack = !vm.completedRole && (vm.flow !== 'main' || vm.selectedRole !== null)

  useEffect(() => {
    if (!canGoBack) return undefined
    return setupTelegramBackButton(vm.handleBack)
  }, [canGoBack, vm.handleBack])

  const completionOverlay = vm.completedRole ? (
    <RegistrationCompleteOverlay
      role={vm.completedRole}
      open
      onContinue={vm.handleRegistrationComplete}
    />
  ) : null

  // Sub-flows — early returns AFTER all hooks
  if (vm.completedRole) {
    return completionOverlay
  }
  if (vm.flow === 'employee') {
    return (
      <EmployeeSubRoleSelector
        onSelectSubRole={vm.handleSubRoleSelect}
        selectedSubRole={vm.selectedSubRole}
        onContinue={vm.handleSubRoleContinue}
        onBack={vm.handleBack}
        employeeSubRoles={vm.employeeSubRoles}
        isLoading={vm.isLoadingPositions}
        isFetching={vm.isFetchingPositions}
        isError={Boolean(vm.errorPositions)}
        onRetry={vm.refetchPositions}
      />
    )
  }

  if (vm.flow === 'telegram_confirm') {
    return (
      <TelegramConfirmStep
        selectedRole={vm.selectedRole}
        onContinue={vm.handleTelegramContinue}
        onBack={vm.handleBack}
      />
    )
  }

  if (vm.flow === 'supplier_category') {
    return (
      <SupplierCategorySelector
        categories={vm.supplierCategories}
        onContinue={vm.handleSupplierCategoryContinue}
        onBack={vm.handleBack}
        isLoading={vm.isLoadingSupplierCategories}
        isFetching={vm.isFetchingSupplierCategories}
        isError={Boolean(vm.errorSupplierCategories)}
        onRetry={vm.refetchSupplierCategories}
      />
    )
  }

  if (vm.flow === 'restaurant') {
    return (
      <RestaurantFormatSelector
        onContinue={vm.handleRestaurantFormatContinue}
        onBack={vm.handleBack}
        restaurantFormats={vm.restaurantFormats}
        isLoading={vm.isLoadingRestaurantFormats}
        isFetching={vm.isFetchingRestaurantFormats}
        isError={Boolean(vm.errorRestaurantFormats)}
        onRetry={vm.refetchRestaurantFormats}
      />
    )
  }

  // Loading / Error / Empty. Пустой каталог — тоже сбой: без ролей регистрацию не пройти.
  if ((vm.isLoading || vm.isFetching) && vm.mainRoles.length === 0) return <LoadingPage />
  if (vm.error || vm.mainRoles.length === 0) {
    return (
      <ErrorState
        className="min-h-screen"
        title={t('roles.loadRolesError')}
        onRetry={vm.refetchRoles}
      />
    )
  }

  return (
    <>
      <OnboardingStepLayout
        currentStep={1}
        totalSteps={3}
        stepNameKey="onboarding.stepNames.role"
        title={t('roles.whoAreYou')}
        subtitle={t('roles.roleChoiceHint')}
        bottomSpace={vm.selectedRole ? ONBOARDING_BOTTOM_CTA_SPACE : undefined}
      >
        <div className="flex flex-col gap-4">
          {vm.mainRoles.map(role => (
            <RoleCard
              key={role.id}
              role={role}
              isSelected={vm.selectedRole === role.id}
              onSelect={vm.handleRoleSelect}
            />
          ))}
        </div>
      </OnboardingStepLayout>
      {vm.selectedRole ? (
        <OnboardingBottomCta onClick={vm.handleRoleContinue} ariaLabel={t('common.continue')}>
          {t('common.continue')}
        </OnboardingBottomCta>
      ) : null}

      <ErrorModal
        isOpen={vm.errorDialogOpen}
        onClose={vm.closeErrorDialog}
        message={vm.errorMessage}
      />
    </>
  )
})
