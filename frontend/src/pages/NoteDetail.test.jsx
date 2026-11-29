import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../lib/axios'
import NoteDetail from './NoteDetail'

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock('react-hot-toast', () => ({
  default: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

vi.mock('../lib/axios', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('../assets/icons/back.svg', () => ({
  default: 'back-icon.svg',
}))

vi.mock('../assets/icons/delete.svg', () => ({
  default: 'delete-icon.svg',
}))

const renderNoteDetail = (id = '42') =>
  render(
    <MemoryRouter initialEntries={[`/notes/${id}`]}>
      <Routes>
        <Route path="/notes/:id" element={<NoteDetail />} />
      </Routes>
    </MemoryRouter>
  )

describe('NoteDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows loading state while fetching note', () => {
    api.get.mockImplementationOnce(() => new Promise(() => {}))

    renderNoteDetail('42')

    expect(screen.getByText(/loading notes/i)).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('/notes/42')
  })

  it('renders fetched note details in form inputs', async () => {
    api.get.mockResolvedValueOnce({
      data: { id: '42', title: 'Sprint Plan', content: 'Finish auth tests' },
    })

    renderNoteDetail('42')

    await waitFor(() => {
      expect(screen.getByLabelText(/title/i)).toHaveValue('Sprint Plan')
      expect(screen.getByLabelText(/content/i)).toHaveValue('Finish auth tests')
    })

    expect(screen.getByRole('link', { name: /back to notes/i })).toHaveAttribute('href', '/')
    expect(screen.getByRole('button', { name: /delete note/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /update/i })).toBeInTheDocument()
  })

  it('shows error toast and fallback message when fetching note fails', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    api.get.mockRejectedValueOnce(new Error('Not found'))

    renderNoteDetail('99')

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to fetch note')
      expect(screen.getByText(/error fetching note/i)).toBeInTheDocument()
    })

    consoleSpy.mockRestore()
  })

  it('blocks update and shows error toast when title or content is whitespace', async () => {
    api.get.mockResolvedValueOnce({
      data: { id: '42', title: 'Sprint Plan', content: 'Finish auth tests' },
    })

    renderNoteDetail('42')

    await waitFor(() => {
      expect(screen.getByLabelText(/title/i)).toHaveValue('Sprint Plan')
    })

    fireEvent.change(screen.getByLabelText(/content/i), { target: { value: '   ' } })
    fireEvent.submit(screen.getByRole('button', { name: /update/i }).closest('form'))

    expect(toast.error).toHaveBeenCalledWith('Your note fields cannot be empty')
    expect(api.put).not.toHaveBeenCalled()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('updates note and navigates home on success', async () => {
    api.get.mockResolvedValueOnce({
      data: { id: '42', title: 'Old Title', content: 'Old Content' },
    })
    api.put.mockResolvedValueOnce({ data: {} })

    renderNoteDetail('42')

    await waitFor(() => {
      expect(screen.getByLabelText(/title/i)).toHaveValue('Old Title')
    })

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'New Title' } })
    fireEvent.change(screen.getByLabelText(/content/i), { target: { value: 'New Content' } })
    fireEvent.click(screen.getByRole('button', { name: /update/i }))

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/notes/42', {
        id: '42',
        title: 'New Title',
        content: 'New Content',
      })
      expect(toast.success).toHaveBeenCalledWith('Note updated successfully')
      expect(mockNavigate).toHaveBeenCalledWith('/')
    })
  })

  it('shows error toast when update fails', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    api.get.mockResolvedValueOnce({
      data: { id: '42', title: 'Old Title', content: 'Old Content' },
    })
    api.put.mockRejectedValueOnce(new Error('Server error'))

    renderNoteDetail('42')

    await waitFor(() => {
      expect(screen.getByLabelText(/title/i)).toHaveValue('Old Title')
    })

    fireEvent.click(screen.getByRole('button', { name: /update/i }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to update note')
      expect(mockNavigate).not.toHaveBeenCalled()
      expect(screen.getByRole('button', { name: /update/i })).toBeEnabled()
    })

    consoleSpy.mockRestore()
  })

  it('does not delete note when confirmation is cancelled', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    api.get.mockResolvedValueOnce({
      data: { id: '42', title: 'Keep Me', content: 'Important' },
    })

    renderNoteDetail('42')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /delete note/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /delete note/i }))

    expect(confirmSpy).toHaveBeenCalledWith('Are you sure you want to delete this note?')
    expect(api.delete).not.toHaveBeenCalled()
    expect(mockNavigate).not.toHaveBeenCalled()

    confirmSpy.mockRestore()
  })

  it('deletes note and navigates home when confirmed', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    api.get.mockResolvedValueOnce({
      data: { id: '42', title: 'Delete Me', content: 'Temp' },
    })
    api.delete.mockResolvedValueOnce({ data: {} })

    renderNoteDetail('42')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /delete note/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /delete note/i }))

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/notes/42')
      expect(toast.success).toHaveBeenCalledWith('Note deleted successfully')
      expect(mockNavigate).toHaveBeenCalledWith('/')
    })

    confirmSpy.mockRestore()
  })

  it('shows error toast when delete fails', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    api.get.mockResolvedValueOnce({
      data: { id: '42', title: 'Delete Me', content: 'Temp' },
    })
    api.delete.mockRejectedValueOnce(new Error('Delete failed'))

    renderNoteDetail('42')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /delete note/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /delete note/i }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to delete note')
      expect(mockNavigate).not.toHaveBeenCalled()
    })

    confirmSpy.mockRestore()
    consoleSpy.mockRestore()
  })
})