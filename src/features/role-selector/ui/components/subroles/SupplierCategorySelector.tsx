/**
 * Выбор категории и типов поставщика на финальном шаге supplier-онбординга.
 */

import { memo, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingState } from './shared/LoadingState'
import { ErrorState } from '@/components/ui/states'
import { RoleDetailsStep } from './shared/RoleDetailsStep'
import { useSupplierTypes } from '../../../model/hooks/useSupplierTypes'
import { useLabels } from '@/shared/i18n/hooks'
import { getSupplierCategoryIcon } from '@/shared/constants/role-icons'

interface SupplierCategorySelectorProps {
  categories: string[]
  onContinue: (category: string, types: string[]) => Promise<boolean> | boolean | void
  onBack: () => void
  isLoading?: boolean
  isFetching?: boolean
  isError?: boolean
  onRetry?: () => void
}

export const SupplierCategorySelector = memo(function SupplierCategorySelector({
  categories,
  onContinue,
  onBack,
  isLoading = false,
  isFetching = false,
  isError = false,
  onRetry,
}: SupplierCategorySelectorProps) {
  const { t } = useTranslation()
  const { getSupplierTypeLabel } = useLabels()
  const [selected, setSelected] = useState<string | null>(null)
  const [selectedTypes, setSelectedTypes] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const {
    supplierTypes,
    isLoading: isLoadingTypes,
    isFetching: isFetchingTypes,
    error: typesError,
    refetch: refetchTypes,
  } = useSupplierTypes({
    enabled: selected !== null,
    supplierCategory: selected ?? 'products',
  })

  const handleToggle = useCallback((value: string) => {
    setSelected(prev => (prev === value ? null : value))
    setSelectedTypes([])
  }, [])

  const handleTypeToggle = useCallback((value: string) => {
    setSelectedTypes(prev =>
      prev.includes(value) ? prev.filter(item => item !== value) : [...prev, value]
    )
  }, [])

  const getCategoryLabel = useCallback(
    (category: string) => t(`roles.supplierCategories.${category}`, { defaultValue: category }),
    [t]
  )

  const handleConfirm = useCallback(async () => {
    if (!selected) return
    setIsSubmitting(true)
    try {
      await onContinue(selected, selectedTypes)
    } finally {
      setIsSubmitting(false)
    }
  }, [selected, selectedTypes, onContinue])

  if (isLoading || isFetching) {
    return <LoadingState />
  }

  if (isError || !categories.length) {
    return (
      <ErrorState
        title={t('roles.categoriesError')}
        onRetry={onRetry}
        retryLabel={t('common.retry', { defaultValue: 'Повторить' })}
      />
    )
  }

  const hasLoadedTypes = selected !== null && !isLoadingTypes && !isFetchingTypes

  // Без типов шаг не пройти, поэтому сбой их загрузки — ошибка с повтором, а не пустой список.
  if (typesError && hasLoadedTypes) {
    return <ErrorState title={t('roles.supplierTypesError')} onRetry={refetchTypes} />
  }

  // Сервер не примет профиль поставщика без типов: кнопка ждёт хотя бы одного.
  const canContinue = selected !== null && selectedTypes.length > 0 && !isSubmitting

  return (
    <RoleDetailsStep
      stepNameKey="onboarding.stepNames.supplier"
      title={t('roles.supplierCategoryTitle')}
      subtitle={t('roles.supplierCategoryDescription')}
      groups={[
        {
          id: 'category',
          label: t('roles.supplierCategoriesLabel', { defaultValue: 'КАТЕГОРИИ' }),
          values: categories,
          selectedValues: selected ? [selected] : [],
          onToggle: handleToggle,
          getLabel: getCategoryLabel,
          getIcon: getSupplierCategoryIcon,
          getAriaLabel: (_category, label) => t('aria.selectSupplierCategory', { label }),
        },
        ...(selected
          ? [
              {
                id: 'types',
                label: t('roles.supplierTypeLabel'),
                hint: supplierTypes.length > 0 ? t('roles.supplierTypeRequiredHint') : undefined,
                values: supplierTypes,
                selectedValues: selectedTypes,
                onToggle: handleTypeToggle,
                getLabel: getSupplierTypeLabel,
                getAriaLabel: (_: string, label: string) => t('aria.selectType', { label }),
                emptyText: hasLoadedTypes ? t('profile.supplierTypesEmpty') : undefined,
              },
            ]
          : []),
      ]}
      ctaText={t('roles.supplierCategoryCta', { defaultValue: 'Смотреть заведения' })}
      onContinue={handleConfirm}
      onBack={onBack}
      canContinue={canContinue}
      isSubmitting={isSubmitting}
      continueButtonAriaLabel={t('common.continue')}
    />
  )
})
