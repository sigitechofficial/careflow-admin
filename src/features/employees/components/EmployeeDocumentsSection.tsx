import * as React from 'react'
import { Eye, FileImage, FileText, MoreHorizontal, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { ApiError } from '@/shared/api/api-client'
import { useAuthStore } from '@/features/auth/store'
import {
  useDeleteEmployeeDocument,
  useEmployeeDocuments,
  useUpdateEmployeeDocument,
  useUploadEmployeeDocument,
} from '@/features/employees/hooks/useEmployeeProfileExtras'
import { resolveMediaUrl } from '@/shared/lib/media-url'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { cn, formatDate } from '@/shared/lib/utils'
import { toastSuccess } from '@/shared/lib/toast'
import { useComplianceTypes } from '@/features/settings/hooks/useLookupsAdmin'

/**
 * Carer profile › Documents (redesigned 1 Dec 2026): the list first, with "Add a document" opening a dialog
 * (choose a file, fill in the details, then Upload; it used to upload the moment a file was picked). Search and a
 * type filter appear once there are more than 5 documents; title and note can be edited. Same API as before.
 */

/** Row type taken from the hook (feature UI may not import the api barrel). */
type EmployeeDocumentRow = NonNullable<ReturnType<typeof useEmployeeDocuments>['data']>[number]

const ACCEPT =
  'application/pdf,image/jpeg,image/png,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const ACCEPT_TYPES = ACCEPT.split(',')
const MAX_BYTES = 10 * 1024 * 1024
const NONE = 'NONE'
const ALL = 'ALL'

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

function FileIcon({ mimeType, className }: { mimeType?: string; className?: string }) {
  const Icon = mimeType?.startsWith('image/') ? FileImage : FileText
  return <Icon className={cn('h-4 w-4 shrink-0 text-muted-foreground', className)} aria-hidden />
}

function FileIconBox({ mimeType }: { mimeType?: string }) {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
      <FileIcon mimeType={mimeType} />
    </span>
  )
}

const SEARCH_FROM = 5

function Field({ label, htmlFor, children, className }: { label: string; htmlFor?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label className="text-xs font-medium text-muted-foreground" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  )
}

export function EmployeeDocumentsSection({
  employeeId,
  apiReady,
}: {
  employeeId: string | null
  apiReady: boolean
}) {
  const canRead = useAuthStore(s => s.can('employees.documents.read'))
  const canUpload = useAuthStore(s => s.can('employees.documents.upload'))
  const canDelete = useAuthStore(s => s.can('employees.documents.delete'))
  const canReadComplianceTypes = useAuthStore(s => s.can('compliance_types.read'))

  const enabled = !!employeeId && apiReady && canRead
  const docsQuery = useEmployeeDocuments(employeeId, enabled)
  const uploadMutation = useUploadEmployeeDocument(employeeId ?? '')
  const updateMutation = useUpdateEmployeeDocument(employeeId ?? '')
  const deleteMutation = useDeleteEmployeeDocument(employeeId ?? '')
  const complianceTypesQuery = useComplianceTypes({ limit: 100 }, enabled && canUpload && canReadComplianceTypes)
  const complianceTypes = complianceTypesQuery.data ?? []

  // Upload form (in a dialog)
  const [addOpen, setAddOpen] = React.useState(false)
  const fileRef = React.useRef<HTMLInputElement>(null)
  const [file, setFile] = React.useState<File | null>(null)
  const [fileError, setFileError] = React.useState<string | null>(null)
  const [typeId, setTypeId] = React.useState(NONE)
  const [title, setTitle] = React.useState('')
  const [note, setNote] = React.useState('')
  const [dragging, setDragging] = React.useState(false)
  const [actionError, setActionError] = React.useState<string | null>(null)

  // List
  const [search, setSearch] = React.useState('')
  const [typeFilter, setTypeFilter] = React.useState(ALL)
  const [editing, setEditing] = React.useState<EmployeeDocumentRow | null>(null)
  const [editName, setEditName] = React.useState('')
  const [editNote, setEditNote] = React.useState('')
  const [deleting, setDeleting] = React.useState<EmployeeDocumentRow | null>(null)
  // Keeps the name while the confirm box fades out after closing.
  const [deleteName, setDeleteName] = React.useState('')

  const docs = docsQuery.data ?? []
  const uploading = uploadMutation.isPending
  const loadError =
    docsQuery.error instanceof ApiError ? docsQuery.error.message : docsQuery.error ? 'Could not load documents.' : null

  const pickFile = (f: File | null | undefined) => {
    setFileError(null)
    setActionError(null)
    if (!f) return
    if (!ACCEPT_TYPES.includes(f.type)) {
      setFileError('Choose a PDF, Word, JPEG or PNG file.')
      return
    }
    if (f.size > MAX_BYTES) {
      setFileError(`This file is ${formatBytes(f.size)}. The limit is 10 MB.`)
      return
    }
    setFile(f)
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, ''))
  }

  const resetForm = () => {
    setFile(null)
    setFileError(null)
    setTypeId(NONE)
    setTitle('')
    setNote('')
  }

  const onUpload = async () => {
    if (!file || !employeeId) {
      setFileError('Choose a file first.')
      return
    }
    setActionError(null)
    try {
      await uploadMutation.mutateAsync({
        file,
        name: title.trim() || file.name,
        description: note.trim() || undefined,
        complianceTypeId: typeId === NONE ? undefined : typeId,
      })
      toastSuccess('Document uploaded')
      resetForm()
      setAddOpen(false)
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Upload failed. Try again.')
    }
  }

  const openEdit = (d: EmployeeDocumentRow) => {
    setEditing(d)
    setEditName(d.name)
    setEditNote(d.description ?? '')
  }

  const onSaveEdit = async () => {
    if (!editing || !editName.trim()) return
    setActionError(null)
    try {
      await updateMutation.mutateAsync({ documentId: editing.id, name: editName.trim(), description: editNote.trim() })
      toastSuccess('Document updated')
      setEditing(null)
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not save the changes.')
    }
  }

  const onConfirmDelete = async () => {
    if (!deleting) return
    setActionError(null)
    try {
      await deleteMutation.mutateAsync(deleting.id)
      toastSuccess('Document removed')
      setDeleting(null)
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not remove the document.')
      setDeleting(null)
    }
  }

  // Types that appear on this carer's documents, for the filter.
  const typeOptions = React.useMemo(() => {
    const seen = new Map<string, string>()
    for (const d of docs) if (d.complianceType) seen.set(d.complianceType.id, d.complianceType.name)
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [docs])
  const hasUntyped = docs.some(d => !d.complianceType)

  const term = search.trim().toLowerCase()
  const shown = docs.filter(d => {
    if (typeFilter === NONE && d.complianceType) return false
    if (typeFilter !== ALL && typeFilter !== NONE && d.complianceType?.id !== typeFilter) return false
    if (!term) return true
    return [d.name, d.description ?? '', d.complianceType?.name ?? ''].some(v => v.toLowerCase().includes(term))
  })

  if (!employeeId || !apiReady) {
    return (
      <p className="text-sm text-muted-foreground">
        Save personal details once to attach documents (insurance, right-to-work, training certificates, etc.).
      </p>
    )
  }

  if (!canRead && !canUpload) {
    return (
      <p className="text-sm text-muted-foreground">
        Your role does not include employee document permissions. Ask an administrator if you need to upload files here.
      </p>
    )
  }

  return (
    <div className="space-y-6" data-testid="employee-documents-section">
      {actionError || loadError ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {actionError ?? loadError}
        </p>
      ) : null}


      {canRead ? (
        <section className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm md:p-5" data-testid="employee-documents-list">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">
              Documents
              <span className="ml-2 text-sm font-normal text-muted-foreground">{docs.length}</span>
            </h2>
            {canUpload ? (
              <Button size="sm" onClick={() => setAddOpen(true)} data-testid="employee-documents-add">
                <Plus className="mr-1 h-4 w-4" aria-hidden />
                Add a document
              </Button>
            ) : null}
          </div>
          {docs.length > SEARCH_FROM ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="h-9 pl-8"
                  placeholder="Search documents…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  aria-label="Search documents"
                />
              </div>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-9 w-full sm:w-52" aria-label="Filter by type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All types</SelectItem>
                  {typeOptions.map(([id, name]) => (
                    <SelectItem key={id} value={id}>
                      {name}
                    </SelectItem>
                  ))}
                  {hasUntyped ? <SelectItem value={NONE}>Type not set</SelectItem> : null}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {docsQuery.isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map(i => (
                <span key={i} className="block h-12 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            // Empty state fills the visible screen height (laptop or large monitor) and sits in the middle.
            <div className="flex min-h-[max(16rem,calc(100dvh_-_24rem))] flex-col items-center justify-center rounded-xl border border-dashed border-border px-4 py-10 text-center">
              <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
                <FileText className="h-6 w-6 text-muted-foreground" aria-hidden />
              </span>
              <p className="mt-2 text-sm font-medium text-foreground">No documents yet</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Files added here, on Skills, Staff reviews or the HR profile all show in this list.
              </p>
              {canUpload ? (
                <Button size="sm" variant="outline" className="mt-4" onClick={() => setAddOpen(true)}>
                  <Upload className="mr-1.5 h-4 w-4" aria-hidden />
                  Add a document
                </Button>
              ) : null}
            </div>
          ) : shown.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              No documents match your search.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-muted/60 text-left text-sm text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Document</th>
                    <th className="px-4 py-3 font-medium">Document type</th>
                    <th className="px-4 py-3 font-medium">Note</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">Uploaded on</th>
                    <th className="w-36 px-4 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(d => {
                    const href = resolveMediaUrl(d.fileUrl) ?? d.fileUrl
                    return (
                      <tr key={d.id} className="border-t border-border">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <FileIconBox mimeType={d.mimeType} />
                            <div className="min-w-0">
                              <p className="break-words font-medium text-foreground">{d.name}</p>
                              {d.tags?.includes('carer-app') ? (
                                // Uploaded by the carer from the app (1 Dec 2026).
                                <span className="mt-1 inline-flex rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300">
                                  From carer app
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {d.complianceType ? (
                            <span className="text-foreground">{d.complianceType.name}</span>
                          ) : (
                            <span className="text-muted-foreground">Not set</span>
                          )}
                        </td>
                        <td className="max-w-[260px] px-4 py-3">
                          {d.description ? (
                            <p className="line-clamp-3 text-sm text-foreground" title={d.description}>
                              {d.description}
                            </p>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {formatDate(d.uploadedDate)}
                          {d.editedAt ? (
                            <p className="mt-0.5 text-xs">
                              Edited {formatDate(d.editedAt)}
                              {d.editedByName ? ` by ${d.editedByName}` : ''}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button asChild size="sm" variant="ghost" className="h-8 px-2">
                              <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`View ${d.name}`}>
                                <Eye className="mr-1.5 h-4 w-4" aria-hidden />
                                View
                              </a>
                            </Button>
                            {canUpload || canDelete ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`More actions for ${d.name}`}>
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  {canUpload ? (
                                    <DropdownMenuItem onSelect={() => openEdit(d)}>
                                      <Pencil className="mr-2 h-4 w-4" aria-hidden />
                                      Edit title and note
                                    </DropdownMenuItem>
                                  ) : null}
                                  {canUpload && canDelete ? <DropdownMenuSeparator /> : null}
                                  {canDelete ? (
                                    <DropdownMenuItem
                                      className="text-destructive focus:text-destructive"
                                      onSelect={() => {
                                        setDeleteName(d.name)
                                        setDeleting(d)
                                      }}
                                    >
                                      <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                                      Remove
                                    </DropdownMenuItem>
                                  ) : null}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {canUpload ? (
        <Dialog
          open={addOpen}
          onOpenChange={open => {
            if (uploading) return
            setAddOpen(open)
            if (!open) resetForm()
          }}
        >
          <DialogContent className="max-w-lg" data-testid="employee-documents-upload">
            <DialogHeader>
              <DialogTitle>Add a document</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-4">
              <p className="text-xs text-muted-foreground">PDF, Word, JPEG or PNG, up to 10 MB.</p>
              <input
                ref={fileRef}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={e => {
                  pickFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />

              {file ? (
                <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                  <FileIcon mimeType={file.type} className="h-5 w-5" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                    <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
                  </div>
                  <Button type="button" size="sm" variant="ghost" onClick={() => fileRef.current?.click()} disabled={uploading}>
                    Change
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    aria-label="Remove chosen file"
                    onClick={() => setFile(null)}
                    disabled={uploading}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  onDragOver={e => {
                    e.preventDefault()
                    setDragging(true)
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={e => {
                    e.preventDefault()
                    setDragging(false)
                    pickFile(e.dataTransfer.files?.[0])
                  }}
                  className={cn(
                    'flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition-colors',
                    dragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30',
                  )}
                >
                  <Upload className="h-5 w-5 text-muted-foreground" aria-hidden />
                  <span className="text-sm font-medium text-foreground">Choose a file or drag it here</span>
                  <span className="text-xs text-muted-foreground">One file at a time</span>
                </button>
              )}
              {fileError ? <p className="text-xs text-destructive">{fileError}</p> : null}

              <div className="grid gap-3 sm:grid-cols-2">
                {canReadComplianceTypes ? (
                  <Field label="Document type">
                    <Select value={typeId} onValueChange={setTypeId} disabled={uploading}>
                      <SelectTrigger aria-label="Document type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>Not set</SelectItem>
                        {complianceTypes.map(t => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                ) : null}
                <Field label="Title" htmlFor="emp-doc-title">
                  <Input
                    id="emp-doc-title"
                    placeholder="e.g. DBS certificate 2026"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    disabled={uploading}
                  />
                </Field>
                <Field label="Note (optional)" htmlFor="emp-doc-note" className="sm:col-span-2">
                  <Input
                    id="emp-doc-note"
                    placeholder="Short note for HR or inspectors"
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    disabled={uploading}
                  />
                </Field>
              </div>

              {actionError ? <p className="text-sm text-destructive">{actionError}</p> : null}
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)} disabled={uploading}>
                Cancel
              </Button>
              <Button type="button" onClick={() => void onUpload()} disabled={uploading || !file}>
                <Upload className="mr-1.5 h-4 w-4" aria-hidden />
                {uploading ? 'Uploading…' : 'Upload'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      <Dialog open={!!editing} onOpenChange={open => !open && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit document</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <Field label="Title" htmlFor="emp-doc-edit-title">
              <Input id="emp-doc-edit-title" value={editName} onChange={e => setEditName(e.target.value)} />
              {!editName.trim() ? <p className="text-xs text-destructive">Enter a title.</p> : null}
            </Field>
            <Field label="Note (optional)" htmlFor="emp-doc-edit-note">
              <Input id="emp-doc-edit-note" value={editNote} onChange={e => setEditNote(e.target.value)} />
            </Field>
            <p className="text-xs text-muted-foreground">To change the file or its type, upload it again and remove this one.</p>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={() => void onSaveEdit()} disabled={!editName.trim() || updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={open => !open && setDeleting(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Remove this document?</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p className="text-sm text-muted-foreground">
              “{deleting?.name ?? deleteName}” will be removed from this carer&apos;s documents.
            </p>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void onConfirmDelete()} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? 'Removing…' : 'Remove'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
