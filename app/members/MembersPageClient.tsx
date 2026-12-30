'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'

import { useRouter, useSearchParams } from 'next/navigation'

import { AccessDenied } from '@/components/AccessDenied'
import {
  employmentStatusLabels,
  genderOptions,
  memberCopy,
  nationalityOptions,
  type EmploymentStatus,
} from '@/lib/i18n/members'
import {
  defaultSortStack,
  defaultVisibleColumns,
  MEMBER_COLUMN_STORAGE_KEY,
  MEMBER_SEARCH_STORAGE_KEY,
  type ColumnKey,
  type SortField,
  type SortOrder,
} from '@/lib/members/constants'
import {
  buildChineseProfileForm,
  buildExpatProfileForm,
  emptyChineseProfile,
  emptyExpatProfile,
  formatSupervisorLabel,
  normalizeTagsInput,
  normalizeText,
  normalizeProfileNumber,
  parseBirthDateFromIdNumber,
} from '@/lib/members/utils'
import { useMemberTableState } from '@/lib/members/useMemberTableState'
import { usePreferredLocale } from '@/lib/usePreferredLocale'
import { MemberDetailDrawerMount } from './components/MemberDetailDrawerMount'
import { MemberFormModal } from './components/MemberFormModal'
import { MembersOverviewTab } from './components/MembersOverviewTab'
import { MembersTab } from './components/MembersTab'
import { MembersPageHeader } from './components/MembersPageHeader'
import { PayrollPayoutsTab } from './components/PayrollPayoutsTab'
import { PermissionsTab } from './components/PermissionsTab'
import { RoleModal } from './components/RoleModal'
import { RolesTab } from './components/RolesTab'
import { TeamSupervisorDialog } from './components/TeamSupervisorDialog'
import { useMemberColumns } from './hooks/useMemberColumns'
import { useFilteredMembers } from './hooks/useFilteredMembers'
import { useMemberFilterOptions } from './hooks/useMemberFilterOptions'
import { useMemberFilterSummary } from './hooks/useMemberFilterSummary'
import { useMemberFormatters } from './hooks/useMemberFormatters'
import { useMemberImportExport } from './hooks/useMemberImportExport'
import { useTeamSupervisors } from './hooks/useTeamSupervisors'
import { useProjects } from './hooks/useProjects'
import { useContractChangeImport } from './hooks/useContractChangeImport'
import { useMembersData } from './hooks/useMembersData'
import { usePermissionStatus } from './hooks/usePermissionStatus'
import { useRoleManagement } from './hooks/useRoleManagement'
import { useSessionPermissions } from './hooks/useSessionPermissions'
import type { Member, MemberBulkPatch, MemberFormState as FormState } from '@/types/members'







type TabKey = 'overview' | 'members' | 'roles' | 'permissions' | 'payroll'

const DEFAULT_EXCLUDED_PROJECT_NAMES = new Set(
  ['阿比让办事处', '铁布高速项目'].map((value) => normalizeText(value)).filter(Boolean),
)
const DEFAULT_EXCLUDED_PROJECT_CODES = new Set(['project-abidjan-office', 'project-tieb-highway'])

export function MembersPageClient() {
  const { locale, setLocale } = usePreferredLocale()
  const t = memberCopy[locale]
  const router = useRouter()
  const searchParams = useSearchParams()
  const { home: breadcrumbHome, members: breadcrumbMembers } = t.breadcrumbs

  const getTodayString = useCallback(() => new Date().toISOString().slice(0, 10), [])
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const [selectedMember, setSelectedMember] = useState<Member | null>(null)
  const [showFilterDrawer, setShowFilterDrawer] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'view'>('create')
  const [formState, setFormState] = useState<FormState>({
    id: undefined,
    username: '',
    password: '',
    name: '',
    gender: genderOptions[0]?.value ?? '',
    nationality: nationalityOptions[0]?.key ?? '',
    phones: [] as string[],
    tags: [],
    joinDate: getTodayString(),
    birthDate: '',
    terminationDate: '',
    terminationReason: '',
    position: '',
    employmentStatus: 'ACTIVE' as EmploymentStatus,
    roleIds: [] as number[],
    projectId: '',
    chineseProfile: { ...emptyChineseProfile },
    expatProfile: { ...emptyExpatProfile },
  })
  const [submitting, setSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [bulkEditMode, setBulkEditMode] = useState(false)
  const [bulkDrafts, setBulkDrafts] = useState<Record<number, MemberBulkPatch>>({})
  const [bulkSaving, setBulkSaving] = useState(false)
  const [phoneInput, setPhoneInput] = useState('')
  const [visibleColumns, setVisibleColumns] = useState<ColumnKey[]>(() => [...defaultVisibleColumns])
  const [showColumnSelector, setShowColumnSelector] = useState(false)
  const columnSelectorRef = useRef<HTMLDivElement | null>(null)
  const bulkReadOnlyColumns = useMemo(
    () =>
      new Set<ColumnKey>([
        'sequence',
        'name',
        'username',
        'birthDate',
        'chineseSupervisor',
        'contractNumber',
        'roles',
        'createdAt',
        'updatedAt',
        'actions',
      ]),
    [],
  )
  const bulkEditableColumns = useMemo(
    () => visibleColumns.filter((key) => !bulkReadOnlyColumns.has(key)),
    [visibleColumns, bulkReadOnlyColumns],
  )
  const [showPhonePicker, setShowPhonePicker] = useState(false)
  const phonePickerRef = useRef<HTMLDivElement | null>(null)
  const [profileExpanded, setProfileExpanded] = useState(false)
  const [skipImportHistory, setSkipImportHistory] = useState(false)
  const [showTeamSupervisorDialog, setShowTeamSupervisorDialog] = useState(false)
  const importInputRef = useRef<HTMLInputElement | null>(null)
  const contractChangeImportInputRef = useRef<HTMLInputElement | null>(null)
  const contractAuditInputRef = useRef<HTMLInputElement | null>(null)
  const [contractAuditLoading, setContractAuditLoading] = useState(false)
  const defaultFiltersAppliedRef = useRef(false)
  const {
    filters,
    filterActions,
    filtersOpen,
    setFiltersOpen,
    page,
    setPage,
    pageInput,
    setPageInput,
    pageSize,
    setPageSize,
    sortStack,
    setSortStack,
    resetFilters,
    filtersHydrated,
    filtersLoadedFromStorage,
  } = useMemberTableState({ defaultPageSize: 20, defaultSortStack })
  const [searchDraft, setSearchDraft] = useState('')
  const [searchKeyword, setSearchKeyword] = useState('')
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const stored = window.localStorage.getItem(MEMBER_SEARCH_STORAGE_KEY)
      if (stored !== null) {
        setSearchKeyword(stored)
        setSearchDraft(stored)
      }
    } catch (error) {
      console.error('Failed to load member search keyword', error)
    }
  }, [])
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(MEMBER_SEARCH_STORAGE_KEY, searchKeyword)
    } catch (error) {
      console.error('Failed to persist member search keyword', error)
    }
  }, [searchKeyword])
  const commitSearch = useCallback(() => {
    const nextKeyword = searchDraft.trim()
    setSearchKeyword(nextKeyword)
    setSearchDraft(nextKeyword)
  }, [searchDraft])
  const clearSearch = useCallback(() => {
    setSearchDraft('')
    setSearchKeyword('')
  }, [])
  const {
    nameFilters,
    usernameFilters,
    genderFilters,
    nationalityFilters,
    phoneFilters,
    joinDateFilters,
    positionFilters,
    statusFilters,
    roleFilters,
    tagFilters,
    projectFilters,
    teamFilters,
    chineseSupervisorFilters,
    contractNumberFilters,
    contractTypeFilters,
    contractStartDateFilters,
    contractEndDateFilters,
    salaryCategoryFilters,
    baseSalaryFilters,
    netMonthlyFilters,
    maritalStatusFilters,
    childrenCountFilters,
    cnpsNumberFilters,
    cnpsDeclarationCodeFilters,
    provenanceFilters,
    frenchNameFilters,
    idNumberFilters,
    passportNumberFilters,
    educationAndMajorFilters,
    certificationsFilters,
    domesticMobileFilters,
    emergencyContactNameFilters,
    emergencyContactPhoneFilters,
    redBookValidYearsFilters,
    cumulativeAbroadYearsFilters,
    birthplaceFilters,
    residenceInChinaFilters,
    medicalHistoryFilters,
    healthStatusFilters,
    createdAtFilters,
    updatedAtFilters,
  } = filters
  const {
    setNameFilters,
    setUsernameFilters,
    setGenderFilters,
    setNationalityFilters,
    setPhoneFilters,
    setJoinDateFilters,
    setPositionFilters,
    setStatusFilters,
    setRoleFilters,
    setTagFilters,
    setProjectFilters,
    setTeamFilters,
    setChineseSupervisorFilters,
    setContractNumberFilters,
    setContractTypeFilters,
    setContractStartDateFilters,
    setContractEndDateFilters,
    setSalaryCategoryFilters,
    setBaseSalaryFilters,
    setNetMonthlyFilters,
    setMaritalStatusFilters,
    setChildrenCountFilters,
    setCnpsNumberFilters,
    setCnpsDeclarationCodeFilters,
    setProvenanceFilters,
    setFrenchNameFilters,
    setIdNumberFilters,
    setPassportNumberFilters,
    setEducationAndMajorFilters,
    setCertificationsFilters,
    setDomesticMobileFilters,
    setEmergencyContactNameFilters,
    setEmergencyContactPhoneFilters,
    setRedBookValidYearsFilters,
    setCumulativeAbroadYearsFilters,
    setBirthplaceFilters,
    setResidenceInChinaFilters,
    setMedicalHistoryFilters,
    setHealthStatusFilters,
    setCreatedAtFilters,
    setUpdatedAtFilters,
  } = filterActions
  const {
    authLoaded,
    canViewMembers,
    canCreateMember,
    canUpdateMember,
    canDeleteMember,
    canCreateRole,
    canUpdateRole,
    canDeleteRole,
    canViewRole,
    canAssignRole,
    canViewPermissions,
    canUpdatePermissions,
    canViewPayroll,
    canManagePayroll,
    shouldShowAccessDenied,
    isViewerChinese,
    viewerNationality,
  } = useSessionPermissions()
  useEffect(() => {
    if (activeTab === 'permissions' && !canViewPermissions) {
      setActiveTab('members')
    }
    if (activeTab === 'payroll' && !canViewPayroll) {
      setActiveTab('members')
    }
  }, [activeTab, canViewPermissions, canViewPayroll])

  useEffect(() => {
    const tabParam = searchParams?.get('tab')
    if (!tabParam) return
    if (tabParam === 'overview') {
      setActiveTab('overview')
      return
    }
    if (tabParam === 'payroll' && canViewPayroll) {
      setActiveTab('payroll')
      return
    }
    if (tabParam === 'permissions' && canViewPermissions) {
      setActiveTab('permissions')
      return
    }
    if (tabParam === 'roles') {
      setActiveTab('roles')
      return
    }
    if (tabParam === 'members') {
      setActiveTab('members')
    }
  }, [searchParams, canViewPayroll, canViewPermissions])
  const statusLabels = employmentStatusLabels[locale]
  const {
    nationalityByRegion,
    findNationalityLabel,
    findGenderLabel,
    formatProfileText,
    formatProfileNumber,
    formatProfileList,
    formatSalary,
  } = useMemberFormatters({ locale, t })
  const {
    membersData,
    rolesData,
    permissionsData,
    setPermissionsData,
    loading,
    error,
    loadData,
  } = useMembersData({
    authLoaded,
    canViewMembers,
    canViewPermissions,
    canViewRole,
    canAssignRole,
    loadErrorMessage: t.feedback.loadError,
  })
  const chineseSupervisorOptions = useMemo(() => {
    const localeId = locale === 'fr' ? 'fr' : ['zh-Hans-u-co-pinyin', 'zh-Hans', 'zh']
    const collator = new Intl.Collator(localeId, { numeric: true, sensitivity: 'base' })
    return membersData
      .filter((member) => member.nationality === 'china')
      .map((member) => ({
        value: String(member.id),
        label:
          formatSupervisorLabel({
            name: member.name,
            frenchName: member.chineseProfile?.frenchName ?? null,
            username: member.username,
          }) || member.username,
      }))
      .sort((a, b) => collator.compare(a.label, b.label))
  }, [membersData, locale])
  const canViewTeamSupervisors = canViewMembers || canCreateMember || canUpdateMember
  const {
    teamSupervisors,
    teamSupervisorMap,
    loading: teamSupervisorLoading,
    error: teamSupervisorError,
    refresh: refreshTeamSupervisors,
  } = useTeamSupervisors({ enabled: canViewTeamSupervisors })
  const { projectOptions, projects } = useProjects({
    enabled: canViewMembers || canCreateMember || canUpdateMember,
  })
  const {
    showRoleModal,
    roleSubmitting,
    roleError,
    roleFormState,
    editingRoleId,
    setRoleFormState,
    openCreateRoleModal,
    openEditRoleModal,
    closeRoleModal,
    togglePermission,
    handleCreateRole,
    handleDeleteRole,
  } = useRoleManagement({
    t,
    canCreateRole,
    canUpdateRole,
    canDeleteRole,
    loadData,
  })
  const {
    permissionError,
    editingPermissionId,
    permissionStatusDraft,
    permissionUpdatingId,
    setPermissionStatusDraft,
    startEditPermission,
    cancelEditPermission,
    savePermissionStatus,
  } = usePermissionStatus({
    t,
    canUpdatePermissions,
    setPermissionsData,
  })
  const { columnOptions, columnLabels, templateColumnLabels, templateColumns } = useMemberColumns({
    t,
    canAssignRole,
    isViewerChinese,
  })
  const {
    positionOptions,
    salaryCategoryOptions,
    maritalStatusOptions,
    provenanceOptions,
    bankNameOptions,
    teamOptions,
    nameFilterOptions,
    usernameFilterOptions,
    genderFilterOptions,
    nationalityFilterOptions,
    phoneFilterOptions,
    tagFilterOptions,
    joinDateFilterOptions,
    positionFilterOptions,
    statusFilterOptions,
    roleFilterOptions,
    teamFilterOptions,
    projectFilterOptions,
    chineseSupervisorFilterOptions,
    contractNumberFilterOptions,
    contractTypeFilterOptions,
    contractStartDateFilterOptions,
    contractEndDateFilterOptions,
    salaryCategoryFilterOptions,
    baseSalaryFilterOptions,
    netMonthlyFilterOptions,
    maritalStatusFilterOptions,
    childrenCountFilterOptions,
    cnpsNumberFilterOptions,
    cnpsDeclarationCodeFilterOptions,
    provenanceFilterOptions,
    frenchNameFilterOptions,
    idNumberFilterOptions,
    passportNumberFilterOptions,
    educationAndMajorFilterOptions,
    certificationsFilterOptions,
    domesticMobileFilterOptions,
    emergencyContactNameFilterOptions,
    emergencyContactPhoneFilterOptions,
    redBookValidYearsFilterOptions,
    cumulativeAbroadYearsFilterOptions,
    birthplaceFilterOptions,
    residenceInChinaFilterOptions,
    medicalHistoryFilterOptions,
    healthStatusFilterOptions,
    createdAtFilterOptions,
    updatedAtFilterOptions,
  } = useMemberFilterOptions({
    membersData,
    rolesData,
    projects,
    locale,
    t,
    canAssignRole,
    statusLabels,
    findNationalityLabel,
    teamSupervisorMap,
  })
  const resolveRoleName = useCallback(
    (role: { id: number; name: string }) => {
      const match = rolesData.find((item) => item.id === role.id || item.name === role.name)
      return match?.name ?? role.name
    },
    [rolesData],
  )
  const activePermissions = useMemo(
    () => permissionsData.filter((permission) => permission.status === 'ACTIVE'),
    [permissionsData],
  )
  const filteredMembers = useFilteredMembers({
    membersData,
    sortStack,
    locale,
    findGenderLabel,
    findNationalityLabel,
    statusLabels,
    resolveRoleName,
    canAssignRole,
    keyword: searchKeyword,
    teamSupervisorMap,
    nameFilters,
    usernameFilters,
    genderFilters,
    nationalityFilters,
    phoneFilters,
    joinDateFilters,
    positionFilters,
    statusFilters,
    roleFilters,
    tagFilters,
    projectFilters,
    teamFilters,
    chineseSupervisorFilters,
    contractNumberFilters,
    contractTypeFilters,
    contractStartDateFilters,
    contractEndDateFilters,
    salaryCategoryFilters,
    baseSalaryFilters,
    netMonthlyFilters,
    maritalStatusFilters,
    childrenCountFilters,
    cnpsNumberFilters,
    cnpsDeclarationCodeFilters,
    provenanceFilters,
    frenchNameFilters,
    idNumberFilters,
    passportNumberFilters,
    educationAndMajorFilters,
    certificationsFilters,
    domesticMobileFilters,
    emergencyContactNameFilters,
    emergencyContactPhoneFilters,
    redBookValidYearsFilters,
    cumulativeAbroadYearsFilters,
    birthplaceFilters,
    residenceInChinaFilters,
    medicalHistoryFilters,
    healthStatusFilters,
    createdAtFilters,
    updatedAtFilters,
  })
  const { hasActiveFilters, activeFilterCount } = useMemberFilterSummary({
    nameFilters,
    usernameFilters,
    genderFilters,
    nationalityFilters,
    phoneFilters,
    joinDateFilters,
    positionFilters,
    statusFilters,
    roleFilters,
    tagFilters,
    projectFilters,
    teamFilters,
    chineseSupervisorFilters,
    contractNumberFilters,
    contractTypeFilters,
    contractStartDateFilters,
    contractEndDateFilters,
    salaryCategoryFilters,
    baseSalaryFilters,
    netMonthlyFilters,
    maritalStatusFilters,
    childrenCountFilters,
    cnpsNumberFilters,
    cnpsDeclarationCodeFilters,
    provenanceFilters,
    frenchNameFilters,
    idNumberFilters,
    passportNumberFilters,
    educationAndMajorFilters,
    certificationsFilters,
    domesticMobileFilters,
    emergencyContactNameFilters,
    emergencyContactPhoneFilters,
    redBookValidYearsFilters,
    cumulativeAbroadYearsFilters,
    birthplaceFilters,
    residenceInChinaFilters,
    medicalHistoryFilters,
    healthStatusFilters,
    createdAtFilters,
    updatedAtFilters,
    keyword: searchKeyword,
    canAssignRole,
  })
  const {
    importing,
    exporting,
    templateDownloading,
    handleImportFileChange,
    handleExportMembers,
    handleDownloadTemplate,
  } = useMemberImportExport({
    t,
    locale,
    canCreateMember,
    canViewMembers,
    canAssignRole,
    canDeleteMember,
    rolesData,
    members: filteredMembers,
    visibleColumns,
    columnLabels,
    templateColumns,
    templateColumnLabels,
    statusLabels,
    formatProfileText,
    formatProfileNumber,
    formatProfileList,
    formatSalary,
    findGenderLabel,
    findNationalityLabel,
    resolveRoleName,
    loadData,
    setActionError,
    setActionNotice,
    skipChangeHistory: canDeleteMember ? skipImportHistory : false,
  })
  const {
    importing: contractChangeImporting,
    handleImportFileChange: handleContractChangeImportFileChange,
    templateDownloading: contractChangeTemplateDownloading,
    handleDownloadTemplate: handleContractChangeTemplateDownload,
  } = useContractChangeImport({
    t,
    canUpdateMember,
    loadData,
    setActionError,
    setActionNotice,
  })
  const isSortDefault = useMemo(
    () =>
      sortStack.length === defaultSortStack.length &&
      sortStack.every(
        (spec, index) =>
          spec.field === defaultSortStack[index]?.field &&
          spec.order === defaultSortStack[index]?.order,
      ),
    [sortStack],
  )

  const applyDefaultFilters = useCallback(() => {
    if (projectFilterOptions.length === 0) return
    const excludedProjectNames = new Set(DEFAULT_EXCLUDED_PROJECT_NAMES)
    projects.forEach((project) => {
      if (!project.code || !DEFAULT_EXCLUDED_PROJECT_CODES.has(project.code)) return
      const normalized = normalizeText(project.name)
      if (normalized) excludedProjectNames.add(normalized)
    })
    const nextProjectFilters = projectFilterOptions
      .map((option) => option.value)
      .filter((value) => !excludedProjectNames.has(normalizeText(value)))
    setProjectFilters(nextProjectFilters)
  }, [projectFilterOptions, projects, setProjectFilters])

  useEffect(() => {
    if (!filtersHydrated || filtersLoadedFromStorage || defaultFiltersAppliedRef.current) return
    if (projectFilterOptions.length === 0) return
    if (projectFilters.length === 0) {
      applyDefaultFilters()
    }
    defaultFiltersAppliedRef.current = true
  }, [
    applyDefaultFilters,
    filtersHydrated,
    filtersLoadedFromStorage,
    projectFilterOptions.length,
    projectFilters.length,
  ])

  const clearFilters = () => {
    resetFilters()
    clearSearch()
    applyDefaultFilters()
  }

  const modalTitle = formMode === 'view' ? t.actions.view : t.actions.create
  const modalSubtitle = t.modalSubtitle
  const filterControlProps = {
    allLabel: t.filters.all,
    selectedLabel: t.filters.selected,
    selectAllLabel: t.filters.selectAll,
    clearLabel: t.filters.clear,
    noOptionsLabel: t.filters.noOptions,
    searchPlaceholder: t.filters.searchPlaceholder,
  }


  const resetForm = () => {
    setFormState({
      id: undefined,
      username: '',
      password: '',
      name: '',
      gender: genderOptions[0]?.value ?? '',
      nationality: nationalityOptions[0]?.key ?? '',
      phones: [],
      tags: [],
      joinDate: getTodayString(),
      birthDate: '',
      terminationDate: '',
      terminationReason: '',
      position: '',
      employmentStatus: 'ACTIVE',
      roleIds: [],
      projectId: '',
      chineseProfile: { ...emptyChineseProfile },
      expatProfile: { ...emptyExpatProfile },
    })
    setPhoneInput('')
    setProfileExpanded(false)
  }

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (columnSelectorRef.current && !columnSelectorRef.current.contains(event.target as Node)) {
        setShowColumnSelector(false)
      }
      if (phonePickerRef.current && !phonePickerRef.current.contains(event.target as Node)) {
        setShowPhonePicker(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const stored = localStorage.getItem(MEMBER_COLUMN_STORAGE_KEY)
      if (!stored) return
      const parsed = JSON.parse(stored)
      if (!Array.isArray(parsed)) return
      const filtered = parsed.filter((item) =>
        typeof item === 'string' && columnOptions.some((opt) => opt.key === item),
      ) as ColumnKey[]
      if (filtered.length || stored.trim() === '[]') {
        setVisibleColumns(filtered)
      } else {
        setVisibleColumns(defaultVisibleColumns)
      }
    } catch (error) {
      console.error('Failed to load member columns', error)
    }
  }, [columnOptions])

  useEffect(() => {
    if (canAssignRole) return
    setSortStack((prev) => prev.filter((item) => item.field !== 'roles'))
  }, [canAssignRole, setSortStack])

  const persistVisibleColumns = (next: ColumnKey[]) => {
    setVisibleColumns(next)
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(MEMBER_COLUMN_STORAGE_KEY, JSON.stringify(next))
      } catch (error) {
        console.error('Failed to persist member columns', error)
      }
    }
  }

  const toggleColumn = (key: ColumnKey) => {
    persistVisibleColumns(
      visibleColumns.includes(key)
        ? visibleColumns.filter((item) => item !== key)
        : [...visibleColumns, key],
    )
  }

  const toggleColumnGroup = (keys: ColumnKey[]) => {
    if (keys.length === 0) return
    const hasAll = keys.every((key) => visibleColumns.includes(key))
    if (hasAll) {
      persistVisibleColumns(visibleColumns.filter((key) => !keys.includes(key)))
      return
    }
    const next = Array.from(new Set([...visibleColumns, ...keys]))
    persistVisibleColumns(next)
  }

  const selectAllColumns = () => persistVisibleColumns(columnOptions.map((item) => item.key))
  const restoreDefaultColumns = () => persistVisibleColumns([...defaultVisibleColumns])
  const clearColumns = () => persistVisibleColumns([])
  const isVisible = (key: ColumnKey) => {
    if (key === 'roles' && !canAssignRole) return false
    return visibleColumns.includes(key)
  }

  const openCreateModal = () => {
    if (!canCreateMember) {
      setActionError(t.errors.needMemberCreate)
      return
    }
    setActionError(null)
    resetForm()
    setFormMode('create')
    setShowCreateModal(true)
  }

  const openEditPage = (member: Member) => {
    if (!canUpdateMember) {
      setActionError(t.errors.needMemberUpdate)
      return
    }
    setActionError(null)
    if (typeof window !== 'undefined') {
      window.open(`/members/${member.id}`, '_blank', 'noopener,noreferrer')
    }
  }

  const openViewModal = (member: Member) => {
    setActionError(null)
    setFormState({
      id: member.id,
      username: member.username,
      password: '',
      name: member.name ?? '',
      gender: member.gender ?? (genderOptions[0]?.value ?? ''),
      nationality: member.nationality ?? (nationalityOptions[0]?.key ?? ''),
      phones: member.phones?.length ? member.phones : [],
      tags: member.tags ?? [],
      joinDate: member.joinDate ? member.joinDate.slice(0, 10) : '',
      birthDate: member.birthDate ? member.birthDate.slice(0, 10) : '',
      terminationDate: member.terminationDate ? member.terminationDate.slice(0, 10) : '',
      terminationReason: member.terminationReason ?? '',
      position: member.position ?? '',
      employmentStatus: member.employmentStatus ?? 'ACTIVE',
      roleIds: member.roles?.map((role) => role.id) ?? [],
      projectId: member.project?.id ? String(member.project.id) : '',
      chineseProfile: buildChineseProfileForm(member.chineseProfile),
      expatProfile: buildExpatProfileForm(member.expatProfile),
    })
    setPhoneInput('')
    setProfileExpanded(true)
    setFormMode('view')
    setShowCreateModal(true)
  }

  const toggleRole = (roleId: number) => {
    setFormState((prev) => ({
      ...prev,
      roleIds: prev.roleIds.includes(roleId)
        ? prev.roleIds.filter((id) => id !== roleId)
        : [...prev.roleIds, roleId],
    }))
  }

  const addPhoneFromInput = () => {
    const trimmed = phoneInput.trim()
    if (!trimmed) return
    setFormState((prev) => {
      const next = Array.from(new Set([...prev.phones.filter(Boolean), trimmed]))
      return { ...prev, phones: next }
    })
    setPhoneInput('')
  }

  const removePhone = (index: number) => {
    setFormState((prev) => {
      const next = [...prev.phones]
      next.splice(index, 1)
      return { ...prev, phones: next }
    })
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canCreateMember) {
      setActionError(t.errors.needMemberCreate)
      return
    }
    setSubmitting(true)
    setActionError(null)
    const phoneList = [
      ...(formState.phones ?? []).map((phone) => phone.trim()).filter(Boolean),
      phoneInput.trim(),
    ].filter(Boolean)
    const normalizedTags = normalizeTagsInput(formState.tags)
    const joinDateValue = formState.joinDate || getTodayString()
    const birthDateValue = formState.birthDate.trim()
    let resolvedBirthDate = birthDateValue
    if (!resolvedBirthDate && formState.nationality === 'china') {
      resolvedBirthDate = parseBirthDateFromIdNumber(formState.chineseProfile.idNumber)
    }
    const isChinese = formState.nationality === 'china'
    const isTerminated = formState.employmentStatus === 'TERMINATED'
    const terminationDateValue = formState.terminationDate.trim()
    const terminationReasonValue = formState.terminationReason.trim()
    const chineseProfilePayload = {
      frenchName: formState.chineseProfile.frenchName.trim() || null,
      idNumber: formState.chineseProfile.idNumber.trim() || null,
      passportNumber: formState.chineseProfile.passportNumber.trim() || null,
      educationAndMajor: formState.chineseProfile.educationAndMajor.trim() || null,
      certifications: formState.chineseProfile.certifications.map((item) => item.trim()).filter(Boolean),
      domesticMobile: formState.chineseProfile.domesticMobile.trim() || null,
      emergencyContactName: formState.chineseProfile.emergencyContactName.trim() || null,
      emergencyContactPhone: formState.chineseProfile.emergencyContactPhone.trim() || null,
      redBookValidYears: normalizeProfileNumber(formState.chineseProfile.redBookValidYears),
      cumulativeAbroadYears: normalizeProfileNumber(formState.chineseProfile.cumulativeAbroadYears),
      birthplace: formState.chineseProfile.birthplace.trim() || null,
      residenceInChina: formState.chineseProfile.residenceInChina.trim() || null,
      medicalHistory: formState.chineseProfile.medicalHistory.trim() || null,
      healthStatus: formState.chineseProfile.healthStatus.trim() || null,
    }
    const expatProfilePayload = {
      team: formState.expatProfile.team.trim() || null,
      chineseSupervisorId: formState.expatProfile.chineseSupervisorId
        ? Number(formState.expatProfile.chineseSupervisorId)
        : null,
      contractNumber: formState.expatProfile.contractNumber.trim() || null,
      contractType: formState.expatProfile.contractType || null,
      contractStartDate: formState.expatProfile.contractStartDate.trim() || null,
      contractEndDate: formState.expatProfile.contractEndDate.trim() || null,
      salaryCategory: formState.expatProfile.salaryCategory.trim() || null,
      prime: formState.expatProfile.prime.trim() || null,
      baseSalaryAmount: formState.expatProfile.baseSalaryAmount.trim() || null,
      baseSalaryUnit: formState.expatProfile.baseSalaryUnit || null,
      netMonthlyAmount: formState.expatProfile.netMonthlyAmount.trim() || null,
      netMonthlyUnit: formState.expatProfile.netMonthlyUnit || null,
      maritalStatus: formState.expatProfile.maritalStatus.trim() || null,
      childrenCount: formState.expatProfile.childrenCount.trim() || null,
      cnpsNumber: formState.expatProfile.cnpsNumber.trim() || null,
      cnpsDeclarationCode: formState.expatProfile.cnpsDeclarationCode.trim() || null,
      provenance: formState.expatProfile.provenance.trim() || null,
      bankAccountNumber: formState.expatProfile.bankAccountNumber.trim() || null,
      bankName: formState.expatProfile.bankName.trim() || null,
      emergencyContactName: formState.expatProfile.emergencyContactName.trim() || null,
      emergencyContactPhone: formState.expatProfile.emergencyContactPhone.trim() || null,
    }
    const projectIdValue = formState.projectId ? Number(formState.projectId) : null
    if (expatProfilePayload.netMonthlyAmount && !expatProfilePayload.netMonthlyUnit) {
      expatProfilePayload.netMonthlyUnit = 'MONTH'
    }
    const payload: {
      username: string
      password: string
      name: string
      gender: string
      nationality: string
      phones: string[]
      tags: string[]
      joinDate: string | undefined
      birthDate: string
      terminationDate: string | null
      terminationReason: string | null
      position: string | null
      employmentStatus: EmploymentStatus
      projectId: number | null
      roleIds?: number[]
      chineseProfile: typeof chineseProfilePayload
      expatProfile: typeof expatProfilePayload
    } = {
      username: formState.username.trim(),
      password: formState.password,
      name: formState.name.trim(),
      gender: formState.gender,
      nationality: formState.nationality,
      phones: phoneList,
      tags: normalizedTags,
      joinDate: joinDateValue,
      birthDate: resolvedBirthDate,
      terminationDate: isTerminated ? terminationDateValue : null,
      terminationReason: isTerminated ? terminationReasonValue : null,
      position: formState.position.trim() || null,
      employmentStatus: formState.employmentStatus,
      projectId: projectIdValue,
      chineseProfile: chineseProfilePayload,
      expatProfile: expatProfilePayload,
    }
    if (canAssignRole) {
      payload.roleIds = formState.roleIds
    }

    try {
      if (!payload.username) {
        throw new Error(t.errors.usernameRequired)
      }
      if (!payload.password) {
        throw new Error(t.errors.passwordRequired)
      }
      if (!payload.birthDate) {
        throw new Error(t.errors.birthDateRequired)
      }
      if (isTerminated && !terminationDateValue) {
        throw new Error(t.errors.terminationDateRequired)
      }
      if (isTerminated && !terminationReasonValue) {
        throw new Error(t.errors.terminationReasonRequired)
      }
      if (
        !isChinese &&
        expatProfilePayload.contractType === 'CDD' &&
        expatProfilePayload.baseSalaryUnit === 'HOUR'
      ) {
        throw new Error(t.errors.baseSalaryUnitInvalid)
      }
      const res = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? t.feedback.submitError)
      }
      setShowCreateModal(false)
      await loadData()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.feedback.submitError)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (member: Member) => {
    if (!canDeleteMember) {
      setActionError(t.errors.needMemberDelete)
      return
    }
    if (!window.confirm(t.feedback.deleteConfirm(member.username))) return
    setSubmitting(true)
    setActionError(null)
    try {
      const res = await fetch(`/api/members/${member.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        if (data.code === 'MEMBER_HAS_LEADER_LOGS') throw new Error(t.errors.memberHasLeaderLogs)
        throw new Error(data.error ?? t.feedback.submitError)
      }
      await loadData()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.feedback.submitError)
    } finally {
      setSubmitting(false)
    }
  }

  const updateBulkDraftField = useCallback(
    (memberId: number, path: string, value: string | null | undefined) => {
      setBulkDrafts((prev) => {
        const next = { ...prev }
        const current = { ...(next[memberId] ?? {}) } as Record<string, unknown>
        const segments = path.split('.')
        if (segments.length === 1) {
          const key = segments[0] as keyof MemberBulkPatch
          if (value === undefined) {
            delete current[key]
          } else {
            current[key] = value
          }
        } else {
          const [scope, field] = segments
          const nested = { ...((current[scope] as Record<string, unknown>) ?? {}) }
          if (value === undefined) {
            delete nested[field]
          } else {
            nested[field] = value
          }
          if (Object.keys(nested).length === 0) {
            delete current[scope]
          } else {
            current[scope] = nested
          }
        }
        if (Object.keys(current).length === 0) {
          delete next[memberId]
          return next
        }
        next[memberId] = current as MemberBulkPatch
        return next
      })
    },
    [],
  )

  const isBulkPatchEmpty = (patch: MemberBulkPatch | undefined) => {
    if (!patch) return true
    const { expatProfile, chineseProfile, ...rest } = patch
    if (Object.keys(rest).length > 0) return false
    if (expatProfile && Object.keys(expatProfile).length > 0) return false
    if (chineseProfile && Object.keys(chineseProfile).length > 0) return false
    return true
  }

  const startBulkEdit = () => {
    setActionError(null)
    setActionNotice(null)
    setBulkEditMode(true)
  }

  const cancelBulkEdit = () => {
    setBulkDrafts({})
    setBulkSaving(false)
    setBulkEditMode(false)
  }

  const saveBulkEdits = async () => {
    if (!canUpdateMember) {
      setActionError(t.errors.needMemberUpdate)
      return
    }
    const pageIds = new Set(paginatedMembers.map((member) => member.id))
    const items = Object.entries(bulkDrafts)
      .filter(([id, patch]) => pageIds.has(Number(id)) && !isBulkPatchEmpty(patch))
      .map(([id, patch]) => ({ id: Number(id), patch }))
    if (items.length === 0) {
      setActionNotice(t.feedback.bulkSaveEmpty)
      setActionError(null)
      return
    }
    setBulkSaving(true)
    setActionError(null)
    setActionNotice(null)
    try {
      const res = await fetch('/api/members/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? t.feedback.submitError)
      }
      const data = await res.json().catch(() => ({}))
      const results = Array.isArray(data.results) ? data.results : []
      const failed = results.filter((result: { ok: boolean }) => !result.ok)
      const successCount = results.length - failed.length
      if (failed.length > 0) {
        const failedIds = new Set(failed.map((result: { id: number }) => result.id))
        setBulkDrafts((prev) => {
          const next: Record<number, MemberBulkPatch> = {}
          Object.entries(prev).forEach(([id, patch]) => {
            if (failedIds.has(Number(id))) {
              next[Number(id)] = patch
            }
          })
          return next
        })
        setActionError(
          failed[0]?.error ? String(failed[0].error) : t.feedback.submitError,
        )
        setActionNotice(t.feedback.bulkSavePartial(successCount, failed.length))
      } else {
        setActionNotice(t.feedback.bulkSaveSuccess(successCount))
        setBulkDrafts({})
        setBulkEditMode(false)
      }
      if (successCount > 0) {
        await loadData()
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.feedback.submitError)
    } finally {
      setBulkSaving(false)
    }
  }

  const handleImportClick = () => {
    if (!canCreateMember) {
      setActionError(t.errors.needMemberCreate)
      setActionNotice(null)
      return
    }
    if (importInputRef.current) {
      importInputRef.current.value = ''
      importInputRef.current.click()
    }
  }
  const handleContractChangeImportClick = () => {
    if (!canUpdateMember) {
      setActionError(t.errors.needMemberUpdate)
      setActionNotice(null)
      return
    }
    if (contractChangeImportInputRef.current) {
      contractChangeImportInputRef.current.value = ''
      contractChangeImportInputRef.current.click()
    }
  }
  const handleContractAuditClick = () => {
    if (!canViewMembers) {
      setActionError(t.access.needMemberView)
      setActionNotice(null)
      return
    }
    if (contractAuditInputRef.current) {
      contractAuditInputRef.current.value = ''
      contractAuditInputRef.current.click()
    }
  }

  const handleContractAuditFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      if (!file) return
      setContractAuditLoading(true)
      setActionError(null)
      setActionNotice(null)
      try {
        const formData = new FormData()
        formData.append('file', file)
        const res = await fetch('/api/members/contract-audit', {
          method: 'POST',
          body: formData,
        })
        const payload = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(payload.error ?? t.errors.importFailed)
        }
        const reportPath = typeof payload.path === 'string' ? payload.path : ''
        setActionNotice(t.feedback.contractAuditReady(reportPath))
      } catch (err) {
        setActionError(err instanceof Error ? err.message : t.errors.importFailed)
      } finally {
        if (contractAuditInputRef.current) {
          contractAuditInputRef.current.value = ''
        }
        setContractAuditLoading(false)
      }
    },
    [t],
  )

  const handleSort = (field: SortField) => {
    if (field === 'roles' && !canAssignRole) return
    setSortStack((prev) => {
      const existing = prev.find((item) => item.field === field)
      const nextOrder: SortOrder = existing ? (existing.order === 'asc' ? 'desc' : 'asc') : 'desc'
      const filtered = prev.filter((item) => item.field !== field)
      return [{ field, order: nextOrder }, ...filtered].slice(0, 4)
    })
  }

  const clearSort = () => {
    setSortStack(defaultSortStack)
  }

  const sortIndicator = (field: SortField) => {
    const idx = sortStack.findIndex((item) => item.field === field)
    if (idx === -1) return ''
    const arrow = sortStack[idx].order === 'asc' ? '↑' : '↓'
    return `${arrow}${idx + 1}`
  }
  const totalMembers = filteredMembers.length
  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(totalMembers / Math.max(pageSize, 1))),
    [totalMembers, pageSize],
  )
  const paginatedMembers = useMemo(() => {
    const startIndex = (page - 1) * pageSize
    return filteredMembers.slice(startIndex, startIndex + pageSize)
  }, [filteredMembers, page, pageSize])
  const bulkPageDrafts = useMemo(() => {
    const pageIds = new Set(paginatedMembers.map((member) => member.id))
    return Object.entries(bulkDrafts).filter(
      ([id, patch]) => pageIds.has(Number(id)) && !isBulkPatchEmpty(patch),
    )
  }, [bulkDrafts, paginatedMembers])
  const bulkHasChanges = bulkPageDrafts.length > 0

  useEffect(() => {
    setPageInput(String(page))
  }, [page, setPageInput])

  useEffect(() => {
    setPage((prev) => Math.min(totalPages, Math.max(1, prev)))
  }, [totalPages, setPage])

  useEffect(() => {
    setPage(1)
  }, [
    searchKeyword,
    nameFilters,
    usernameFilters,
    genderFilters,
    nationalityFilters,
    phoneFilters,
    joinDateFilters,
    positionFilters,
    statusFilters,
    roleFilters,
    tagFilters,
    teamFilters,
    contractNumberFilters,
    contractTypeFilters,
    salaryCategoryFilters,
    baseSalaryFilters,
    netMonthlyFilters,
    maritalStatusFilters,
    childrenCountFilters,
    cnpsNumberFilters,
    cnpsDeclarationCodeFilters,
    provenanceFilters,
    frenchNameFilters,
    idNumberFilters,
    passportNumberFilters,
    educationAndMajorFilters,
    certificationsFilters,
    domesticMobileFilters,
    emergencyContactNameFilters,
    emergencyContactPhoneFilters,
    redBookValidYearsFilters,
    cumulativeAbroadYearsFilters,
    birthplaceFilters,
    residenceInChinaFilters,
    medicalHistoryFilters,
    healthStatusFilters,
    createdAtFilters,
    updatedAtFilters,
    setPage,
  ])

  const permissionRolesMap = useMemo(() => {
    const map = new Map<number, string[]>()
    rolesData.forEach((role) => {
      role.permissions.forEach((perm) => {
        const bucket = map.get(perm.id) ?? []
        bucket.push(role.name)
        map.set(perm.id, bucket)
      })
    })
    return map
  }, [rolesData])

  const permissions = useMemo(
    () =>
      permissionsData.map((permission) => ({
        ...permission,
        roles: permissionRolesMap.get(permission.id) ?? [],
      })),
    [permissionsData, permissionRolesMap],
  )

  const headcount = membersData.length
  const activeCount = membersData.filter((member) => member.employmentStatus === 'ACTIVE').length
  const roleCount = rolesData.length
  const permissionCoverage = permissions.length
  const headerStats = [
    { label: t.stats.headcount, value: headcount, accent: 'from-sky-400 to-cyan-300' },
    {
      label: t.stats.active,
      value: activeCount,
      accent: 'from-emerald-400 to-lime-300',
      helper: headcount ? `${Math.round((activeCount / headcount) * 100)}%` : undefined,
    },
    { label: t.stats.roles, value: roleCount, accent: 'from-indigo-400 to-blue-300', helper: 'RBAC' },
    ...(canViewPermissions
      ? [
          {
            label: t.stats.coverage,
            value: permissionCoverage,
            accent: 'from-amber-400 to-orange-300',
            helper: t.helpers.permissionCoverage,
          },
        ]
      : []),
  ]
  const availableTabs = useMemo<TabKey[]>(() => {
    const tabs: TabKey[] = ['overview', 'members', 'roles']
    if (canViewPermissions) tabs.push('permissions')
    if (canViewPayroll) tabs.push('payroll')
    return tabs
  }, [canViewPermissions, canViewPayroll])
  const permissionGroups = useMemo(() => {
    const grouped = new Map<string, typeof permissions>()
    permissions.forEach((permission) => {
      const prefix = permission.code.includes(':') ? permission.code.split(':')[0] : 'other'
      const bucket = grouped.get(prefix) ?? []
      bucket.push(permission)
      grouped.set(prefix, bucket)
    })
    return Array.from(grouped.entries()).map(([key, items]) => ({ key, items }))
  }, [permissions])

  const isChineseForm = formState.nationality === 'china'

  if (shouldShowAccessDenied) {
    return (
      <AccessDenied
        locale={locale}
        permissions={['member:view']}
        hint={t.access.hint}
      />
    )
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <MembersPageHeader
        t={t}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        tabs={availableTabs}
        breadcrumbHome={breadcrumbHome}
        breadcrumbMembers={breadcrumbMembers}
        locale={locale}
        onLocaleChange={setLocale}
      />

      <section className="w-full bg-slate-50">
        <div className="mx-auto grid max-w-[1700px] gap-8 px-6 pb-14 pt-6 sm:px-8 xl:px-12 2xl:px-14 min-w-0">
          <div className="min-w-0 w-full rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
            {activeTab === 'overview' ? (
              <MembersOverviewTab
                t={t}
                locale={locale}
                members={membersData}
                loading={loading}
                error={error}
                canViewPayroll={canViewPayroll}
                canUpdateMember={canUpdateMember}
                projectFilterOptions={projectFilterOptions}
                statusFilterOptions={statusFilterOptions}
                nationalityFilterOptions={nationalityFilterOptions}
                teamFilterOptions={teamFilterOptions}
                teamSupervisorMap={teamSupervisorMap}
                projectFilters={projectFilters}
                statusFilters={statusFilters}
                nationalityFilters={nationalityFilters}
                teamFilters={teamFilters}
                onProjectFiltersChange={setProjectFilters}
                onStatusFiltersChange={setStatusFilters}
                onNationalityFiltersChange={setNationalityFilters}
                onTeamFiltersChange={setTeamFilters}
                onViewMember={(member) => setSelectedMember(member)}
                onRefreshMembers={loadData}
              />
            ) : null}

            {activeTab === 'members' ? (
              <MembersTab
                t={t}
                canViewMembers={canViewMembers}
                canCreateMember={canCreateMember}
                canUpdateMember={canUpdateMember}
                canDeleteMember={canDeleteMember}
                submitting={submitting}
                bulkEditMode={bulkEditMode}
                bulkSaving={bulkSaving}
                bulkHasChanges={bulkHasChanges}
                bulkDrafts={bulkDrafts}
                bulkEditableColumns={bulkEditableColumns}
                teamOptions={teamOptions}
                teamSupervisorMap={teamSupervisorMap}
                projectOptions={projectOptions}
                chineseSupervisorOptions={chineseSupervisorOptions}
                onStartBulkEdit={startBulkEdit}
                onCancelBulkEdit={cancelBulkEdit}
                onSaveBulkEdit={saveBulkEdits}
                onBulkFieldChange={updateBulkDraftField}
                canAssignRole={canAssignRole}
                loading={loading}
                error={error}
                actionError={actionError}
                actionNotice={actionNotice}
                importing={importing}
                contractChangeImporting={contractChangeImporting}
                contractAuditLoading={contractAuditLoading}
                contractChangeTemplateDownloading={contractChangeTemplateDownloading}
                exporting={exporting}
                templateDownloading={templateDownloading}
                skipImportHistory={skipImportHistory}
                onToggleSkipImportHistory={setSkipImportHistory}
                onOpenTeamSupervisorDialog={() => setShowTeamSupervisorDialog(true)}
                onImportFileChange={handleImportFileChange}
                onContractChangeImportFileChange={handleContractChangeImportFileChange}
                onContractAuditFileChange={handleContractAuditFileChange}
                onContractChangeTemplateDownload={handleContractChangeTemplateDownload}
                showCreateModal={showCreateModal}
                showFilterDrawer={showFilterDrawer}
                onOpenFilterDrawer={() => setShowFilterDrawer(true)}
                onCloseFilterDrawer={() => setShowFilterDrawer(false)}
                onClearFilters={clearFilters}
                searchDraft={searchDraft}
                onSearchDraftChange={setSearchDraft}
                onSearchCommit={commitSearch}
                hasActiveFilters={hasActiveFilters}
                activeFilterCount={activeFilterCount}
                filterControlProps={filterControlProps}
                nameFilterOptions={nameFilterOptions}
                usernameFilterOptions={usernameFilterOptions}
                genderFilterOptions={genderFilterOptions}
                nationalityFilterOptions={nationalityFilterOptions}
                phoneFilterOptions={phoneFilterOptions}
                tagFilterOptions={tagFilterOptions}
                joinDateFilterOptions={joinDateFilterOptions}
                positionFilterOptions={positionFilterOptions}
                statusFilterOptions={statusFilterOptions}
                roleFilterOptions={roleFilterOptions}
                teamFilterOptions={teamFilterOptions}
                projectFilterOptions={projectFilterOptions}
                chineseSupervisorFilterOptions={chineseSupervisorFilterOptions}
                contractNumberFilterOptions={contractNumberFilterOptions}
                contractTypeFilterOptions={contractTypeFilterOptions}
                contractStartDateFilterOptions={contractStartDateFilterOptions}
                contractEndDateFilterOptions={contractEndDateFilterOptions}
                salaryCategoryFilterOptions={salaryCategoryFilterOptions}
                baseSalaryFilterOptions={baseSalaryFilterOptions}
                netMonthlyFilterOptions={netMonthlyFilterOptions}
                maritalStatusFilterOptions={maritalStatusFilterOptions}
                childrenCountFilterOptions={childrenCountFilterOptions}
                cnpsNumberFilterOptions={cnpsNumberFilterOptions}
                cnpsDeclarationCodeFilterOptions={cnpsDeclarationCodeFilterOptions}
                provenanceFilterOptions={provenanceFilterOptions}
                frenchNameFilterOptions={frenchNameFilterOptions}
                idNumberFilterOptions={idNumberFilterOptions}
                passportNumberFilterOptions={passportNumberFilterOptions}
                educationAndMajorFilterOptions={educationAndMajorFilterOptions}
                certificationsFilterOptions={certificationsFilterOptions}
                domesticMobileFilterOptions={domesticMobileFilterOptions}
                emergencyContactNameFilterOptions={emergencyContactNameFilterOptions}
                emergencyContactPhoneFilterOptions={emergencyContactPhoneFilterOptions}
                redBookValidYearsFilterOptions={redBookValidYearsFilterOptions}
                cumulativeAbroadYearsFilterOptions={cumulativeAbroadYearsFilterOptions}
                birthplaceFilterOptions={birthplaceFilterOptions}
                residenceInChinaFilterOptions={residenceInChinaFilterOptions}
                medicalHistoryFilterOptions={medicalHistoryFilterOptions}
                healthStatusFilterOptions={healthStatusFilterOptions}
                createdAtFilterOptions={createdAtFilterOptions}
                updatedAtFilterOptions={updatedAtFilterOptions}
                nameFilters={nameFilters}
                usernameFilters={usernameFilters}
                genderFilters={genderFilters}
                nationalityFilters={nationalityFilters}
                phoneFilters={phoneFilters}
                tagFilters={tagFilters}
                projectFilters={projectFilters}
                joinDateFilters={joinDateFilters}
                positionFilters={positionFilters}
                statusFilters={statusFilters}
                roleFilters={roleFilters}
                teamFilters={teamFilters}
                chineseSupervisorFilters={chineseSupervisorFilters}
                contractNumberFilters={contractNumberFilters}
                contractTypeFilters={contractTypeFilters}
                contractStartDateFilters={contractStartDateFilters}
                contractEndDateFilters={contractEndDateFilters}
                salaryCategoryFilters={salaryCategoryFilters}
                baseSalaryFilters={baseSalaryFilters}
                netMonthlyFilters={netMonthlyFilters}
                maritalStatusFilters={maritalStatusFilters}
                childrenCountFilters={childrenCountFilters}
                cnpsNumberFilters={cnpsNumberFilters}
                cnpsDeclarationCodeFilters={cnpsDeclarationCodeFilters}
                provenanceFilters={provenanceFilters}
                frenchNameFilters={frenchNameFilters}
                idNumberFilters={idNumberFilters}
                passportNumberFilters={passportNumberFilters}
                educationAndMajorFilters={educationAndMajorFilters}
                certificationsFilters={certificationsFilters}
                domesticMobileFilters={domesticMobileFilters}
                emergencyContactNameFilters={emergencyContactNameFilters}
                emergencyContactPhoneFilters={emergencyContactPhoneFilters}
                redBookValidYearsFilters={redBookValidYearsFilters}
                cumulativeAbroadYearsFilters={cumulativeAbroadYearsFilters}
                birthplaceFilters={birthplaceFilters}
                residenceInChinaFilters={residenceInChinaFilters}
                medicalHistoryFilters={medicalHistoryFilters}
                healthStatusFilters={healthStatusFilters}
                createdAtFilters={createdAtFilters}
                updatedAtFilters={updatedAtFilters}
                setNameFilters={setNameFilters}
                setUsernameFilters={setUsernameFilters}
                setGenderFilters={setGenderFilters}
                setNationalityFilters={setNationalityFilters}
                setPhoneFilters={setPhoneFilters}
                setTagFilters={setTagFilters}
                setProjectFilters={setProjectFilters}
                setJoinDateFilters={setJoinDateFilters}
                setPositionFilters={setPositionFilters}
                setStatusFilters={setStatusFilters}
                setRoleFilters={setRoleFilters}
                setTeamFilters={setTeamFilters}
                setChineseSupervisorFilters={setChineseSupervisorFilters}
                setContractNumberFilters={setContractNumberFilters}
                setContractTypeFilters={setContractTypeFilters}
                setContractStartDateFilters={setContractStartDateFilters}
                setContractEndDateFilters={setContractEndDateFilters}
                setSalaryCategoryFilters={setSalaryCategoryFilters}
                setBaseSalaryFilters={setBaseSalaryFilters}
                setNetMonthlyFilters={setNetMonthlyFilters}
                setMaritalStatusFilters={setMaritalStatusFilters}
                setChildrenCountFilters={setChildrenCountFilters}
                setCnpsNumberFilters={setCnpsNumberFilters}
                setCnpsDeclarationCodeFilters={setCnpsDeclarationCodeFilters}
                setProvenanceFilters={setProvenanceFilters}
                setFrenchNameFilters={setFrenchNameFilters}
                setIdNumberFilters={setIdNumberFilters}
                setPassportNumberFilters={setPassportNumberFilters}
                setEducationAndMajorFilters={setEducationAndMajorFilters}
                setCertificationsFilters={setCertificationsFilters}
                setDomesticMobileFilters={setDomesticMobileFilters}
                setEmergencyContactNameFilters={setEmergencyContactNameFilters}
                setEmergencyContactPhoneFilters={setEmergencyContactPhoneFilters}
                setRedBookValidYearsFilters={setRedBookValidYearsFilters}
                setCumulativeAbroadYearsFilters={setCumulativeAbroadYearsFilters}
                setBirthplaceFilters={setBirthplaceFilters}
                setResidenceInChinaFilters={setResidenceInChinaFilters}
                setMedicalHistoryFilters={setMedicalHistoryFilters}
                setHealthStatusFilters={setHealthStatusFilters}
                setCreatedAtFilters={setCreatedAtFilters}
                setUpdatedAtFilters={setUpdatedAtFilters}
                columnOptions={columnOptions}
                visibleColumns={visibleColumns}
                showColumnSelector={showColumnSelector}
                onToggleColumn={toggleColumn}
                onToggleColumnGroup={toggleColumnGroup}
                onSelectAllColumns={selectAllColumns}
                onRestoreDefaultColumns={restoreDefaultColumns}
                onClearColumns={clearColumns}
                onToggleColumnSelector={() => setShowColumnSelector((prev) => !prev)}
                isVisible={isVisible}
                isSortDefault={isSortDefault}
                onClearSort={clearSort}
                onOpenCreateModal={openCreateModal}
                onImportClick={handleImportClick}
                onContractChangeImportClick={handleContractChangeImportClick}
                onContractAuditClick={handleContractAuditClick}
                onExport={handleExportMembers}
                onDownloadTemplate={handleDownloadTemplate}
                importInputRef={importInputRef}
                contractChangeImportInputRef={contractChangeImportInputRef}
                contractAuditInputRef={contractAuditInputRef}
                columnSelectorRef={columnSelectorRef}
                handleSort={handleSort}
                sortIndicator={sortIndicator}
                members={paginatedMembers}
                rolesData={rolesData}
                locale={locale}
                statusLabels={statusLabels}
                formatProfileText={formatProfileText}
                formatProfileNumber={formatProfileNumber}
                formatProfileList={formatProfileList}
                formatSalary={formatSalary}
                findGenderLabel={findGenderLabel}
                findNationalityLabel={findNationalityLabel}
                onViewMember={(member) => setSelectedMember(member)}
                onEditMember={openEditPage}
                onDeleteMember={handleDelete}
                page={page}
                pageSize={pageSize}
                totalPages={totalPages}
                totalMembers={totalMembers}
                pageInput={pageInput}
                onPageChange={setPage}
                onPageInputChange={setPageInput}
                onPageSizeChange={(value) => {
                  setPageSize(value)
                  setPage(1)
                }}
                stats={headerStats}
                isViewerChinese={isViewerChinese}
              />
            ) : null}

            {activeTab === 'roles' ? (
              <RolesTab
                t={t}
                rolesData={rolesData}
                canViewRole={canViewRole}
                canCreateRole={canCreateRole}
                canUpdateRole={canUpdateRole}
                canDeleteRole={canDeleteRole}
                onOpenCreateRoleModal={openCreateRoleModal}
                onEditRole={openEditRoleModal}
                onDeleteRole={handleDeleteRole}
              />
            ) : null}

            {activeTab === 'permissions' && canViewPermissions ? (
              <PermissionsTab
                t={t}
                permissions={permissions}
                permissionGroups={permissionGroups}
                permissionError={permissionError}
                canViewPermissions={canViewPermissions}
                canUpdatePermissions={canUpdatePermissions}
                editingPermissionId={editingPermissionId}
                permissionStatusDraft={permissionStatusDraft}
                permissionUpdatingId={permissionUpdatingId}
                onStartEdit={startEditPermission}
                onCancelEdit={cancelEditPermission}
                onSave={savePermissionStatus}
                onChangeDraft={setPermissionStatusDraft}
              />
            ) : null}

            {activeTab === 'payroll' ? (
              <PayrollPayoutsTab
                t={t}
                locale={locale}
                members={membersData}
                membersLoading={loading}
                membersError={error}
                teamOptions={teamOptions}
                teamSupervisorMap={teamSupervisorMap}
                chineseSupervisorOptions={chineseSupervisorOptions}
                canViewPayroll={canViewPayroll}
                canManagePayroll={canManagePayroll}
              />
            ) : null}
          </div>
        </div>
      </section>

      <RoleModal
        t={t}
        open={showRoleModal}
        editingRoleId={editingRoleId}
        roleFormState={roleFormState}
        roleError={roleError}
        roleSubmitting={roleSubmitting}
        permissionsData={permissionsData}
        activePermissions={activePermissions}
        onClose={closeRoleModal}
        onSubmit={handleCreateRole}
        onNameChange={(value) => setRoleFormState((prev) => ({ ...prev, name: value }))}
        onTogglePermission={togglePermission}
      />

      <TeamSupervisorDialog
        t={t}
        locale={locale}
        open={showTeamSupervisorDialog}
        canManage={canCreateMember}
        loading={teamSupervisorLoading}
        error={teamSupervisorError}
        teamSupervisors={teamSupervisors}
        supervisorOptions={chineseSupervisorOptions}
        projectOptions={projectOptions}
        onClose={() => setShowTeamSupervisorDialog(false)}
        onRefresh={refreshTeamSupervisors}
      />

      {showCreateModal ? (
        <MemberFormModal
          t={t}
          open={showCreateModal}
          modalTitle={modalTitle}
          modalSubtitle={modalSubtitle}
          locale={locale}
          formMode={formMode}
          formState={formState}
          setFormState={setFormState}
          rolesData={rolesData}
          canAssignRole={canAssignRole}
          onToggleRole={toggleRole}
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleSubmit}
          positionOptions={positionOptions}
          salaryCategoryOptions={salaryCategoryOptions}
          maritalStatusOptions={maritalStatusOptions}
          provenanceOptions={provenanceOptions}
          bankNameOptions={bankNameOptions}
          teamOptions={teamOptions}
          teamSupervisorMap={teamSupervisorMap}
          projectOptions={projectOptions}
          nationalityByRegion={nationalityByRegion}
          statusLabels={statusLabels}
          isChineseForm={isChineseForm}
          profileExpanded={profileExpanded}
          setProfileExpanded={setProfileExpanded}
          showPhonePicker={showPhonePicker}
          setShowPhonePicker={setShowPhonePicker}
          phoneInput={phoneInput}
          setPhoneInput={setPhoneInput}
          addPhoneFromInput={addPhoneFromInput}
          removePhone={removePhone}
          phonePickerRef={phonePickerRef}
          actionError={actionError}
          submitting={submitting}
        />
      ) : null}

      <MemberDetailDrawerMount
        selectedMember={selectedMember}
        onClose={() => setSelectedMember(null)}
        onEdit={(member) => {
          setSelectedMember(null)
          openEditPage(member)
        }}
        teamSupervisorMap={teamSupervisorMap}
        canViewCompensation={canUpdateMember}
        viewerNationality={viewerNationality}
      />
    </main>
  )
}
