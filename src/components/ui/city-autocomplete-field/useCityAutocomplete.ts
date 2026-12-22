import { useState, useMemo, useRef, useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useCities } from '@/shared/lib/hooks/useCities'

interface UseCityAutocompleteProps {
  value: string
  onChange: (value: string) => void
  options?: string[]
  isLoadingOptions?: boolean
  validateOnBlur?: boolean
  disabled?: boolean
}

export const useCityAutocomplete = ({
  value,
  onChange,
  options,
  isLoadingOptions = false,
  validateOnBlur = true,
  disabled = false,
}: UseCityAutocompleteProps) => {
  const { t } = useTranslation()
  const [isFocused, setIsFocused] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [isValid, setIsValid] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearBlurTimer = useCallback(() => {
    if (blurTimer.current !== null) clearTimeout(blurTimer.current)
    blurTimer.current = null
  }, [])
  useEffect(() => clearBlurTimer, [clearBlurTimer])

  const usesExternalOptions = options != null
  const { cities: fetchedCities, isLoading: isFetchingCities } = useCities({
    enabled: !usesExternalOptions && isFocused,
  })

  const cities = usesExternalOptions ? options : fetchedCities
  const isLoadingCities = usesExternalOptions ? isLoadingOptions : isFetchingCities

  const filteredCities = useMemo(() => {
    if (!value.trim()) {
      return cities
    }

    const searchTerm = value.toLowerCase().trim()
    return cities.filter(city => city.toLowerCase().includes(searchTerm))
  }, [cities, value])

  // Город справочника, на который однозначно указывает ввод: совпадает с ним без учёта регистра
  // либо остался единственным подходящим.
  const resolvedCity = useMemo(() => {
    const typed = value.trim().toLowerCase()
    if (!typed) return null

    const exactMatch = cities.find(city => city.toLowerCase() === typed)
    if (exactMatch) return exactMatch

    return filteredCities.length === 1 ? filteredCities[0] : null
  }, [cities, filteredCities, value])

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) return
      onChange(e.target.value)
      setShowSuggestions(true)
      if (!isValid) {
        setIsValid(true)
        setErrorMessage(null)
      }
    },
    [disabled, isValid, onChange]
  )

  const handleInputFocus = useCallback(() => {
    if (disabled) return
    clearBlurTimer()
    setIsFocused(true)
    setShowSuggestions(true)
    setIsValid(true)
    setErrorMessage(null)
  }, [clearBlurTimer, disabled])

  const handleInputBlur = useCallback(() => {
    clearBlurTimer()

    const typed = value.trim()
    // Подставляем город справочника сразу, а не по таймеру ниже: форма читает значение в момент
    // нажатия «Далее», а оно приходит раньше, чем таймер сработает.
    if (validateOnBlur && resolvedCity && resolvedCity !== value) {
      onChange(resolvedCity)
    }

    const isUnknownCity = validateOnBlur && typed !== '' && !resolvedCity
    const blurError = isUnknownCity
      ? t(filteredCities.length > 0 ? 'selectCityFromList' : 'cityNotFound')
      : null

    blurTimer.current = setTimeout(() => {
      blurTimer.current = null
      setShowSuggestions(false)
      setIsFocused(false)
      setIsValid(blurError === null)
      setErrorMessage(blurError)
    }, 200)
  }, [clearBlurTimer, filteredCities.length, onChange, resolvedCity, t, validateOnBlur, value])

  const handleCitySelect = useCallback(
    (city: string) => {
      if (disabled) return
      onChange(city)
      setShowSuggestions(false)
      setIsFocused(false)
      setIsValid(true)
      setErrorMessage(null)
      inputRef.current?.blur()
      // A selection is already validated; discard a blur scheduled with the old input.
      clearBlurTimer()
    },
    [clearBlurTimer, disabled, onChange]
  )

  const handleDropdownClose = useCallback(() => {
    setShowSuggestions(false)
    setIsFocused(false)
  }, [])

  const hasSuggestions = filteredCities.length > 0 && showSuggestions

  return {
    isFocused,
    showSuggestions,
    isValid,
    errorMessage,
    isLoadingCities,
    hasSuggestions,
    filteredCities,
    inputRef,
    containerRef,
    listRef,
    handleInputChange,
    handleInputFocus,
    handleInputBlur,
    handleCitySelect,
    handleDropdownClose,
  }
}
