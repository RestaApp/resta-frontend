import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/ui/form-field'
import { CityAutocompleteField } from '@/components/ui/city-autocomplete-field'
import type { ApiRole } from '@/shared/types/roles.types'
import { USER_NAME_MAX_LENGTH } from '@/shared/utils/userDisplayName'
import type { ProfileFormData } from '../../../model/utils/buildUpdateUserRequest'
import { EditProfileAvatar } from './EditProfileAvatar'

interface EditProfileStepBasicProps {
  apiRole: ApiRole | null
  formData: ProfileFormData
  fieldErrors: Partial<Record<keyof ProfileFormData, string>>
  cities: string[]
  isCitiesLoading: boolean
  isLoading: boolean
  photoUrl?: string | null
  updateField: <K extends keyof ProfileFormData>(field: K, value: ProfileFormData[K]) => void
}

export const EditProfileStepBasic = memo(function EditProfileStepBasic({
  apiRole,
  formData,
  fieldErrors,
  cities,
  isCitiesLoading,
  isLoading,
  photoUrl,
  updateField,
}: EditProfileStepBasicProps) {
  const { t } = useTranslation()
  const isBusinessRole = apiRole === 'restaurant' || apiRole === 'supplier'
  const displayName =
    [formData.name, formData.lastName].filter(Boolean).join(' ').trim() || formData.name

  return (
    <>
      {apiRole === 'employee' ? <EditProfileAvatar photoUrl={photoUrl} name={displayName} /> : null}

      <FormField
        label={`${t('profile.nameLabel')} ${isBusinessRole ? t('profile.nameOrTitle') : ''}`.trim()}
        required
        error={fieldErrors.name}
      >
        <Input
          value={formData.name}
          onChange={e => updateField('name', e.target.value)}
          placeholder={t('profile.form.namePlaceholder')}
          maxLength={USER_NAME_MAX_LENGTH}
          disabled={isLoading}
          aria-invalid={fieldErrors.name ? true : undefined}
        />
      </FormField>

      {apiRole === 'employee' ? (
        <FormField label={t('profile.surname')}>
          <Input
            value={formData.lastName}
            onChange={e => updateField('lastName', e.target.value)}
            placeholder={t('profile.form.surnamePlaceholder')}
            disabled={isLoading}
          />
        </FormField>
      ) : null}

      <FormField label={t('profile.cityRequired')} required error={fieldErrors.city}>
        <CityAutocompleteField
          value={formData.city}
          onChange={value => updateField('city', value)}
          options={cities}
          placeholder={t('profile.form.cityPlaceholder')}
          disabled={isLoading}
          isLoading={isCitiesLoading}
          embedded
          showLocationButton={false}
        />
      </FormField>

      {/* Телефон не обязателен для сохранения профиля — нужен для отклика/публикации
          (см. useEditProfileFormController и баннер готовности профиля). */}
      <FormField
        label={t('profile.phoneRequired')}
        hint={t('profile.phoneHint')}
        error={fieldErrors.phone}
      >
        <Input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={formData.phone}
          onChange={e => updateField('phone', e.target.value)}
          placeholder={t('phone.placeholderExample')}
          disabled={isLoading}
          aria-invalid={fieldErrors.phone ? true : undefined}
        />
      </FormField>
    </>
  )
})
