import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../lib/axios.js'
import CreateNote from './CreateNote'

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

vi.mock('../lib/axios.js', () => ({
  default: {
    post: vi.fn(),
  },
}))

vi.mock('../assets/icons/back.svg', () => ({
  default: 'back-icon.svg',
}))

const renderCreateNote = () =>
  render(
    <MemoryRouter>
      <CreateNote />
    </MemoryRouter>
  )

describe('CreateNote', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders form inputs, submit button, and back link', () => {
    renderCreateNote()

    expect(screen.getByRole('heading', { name: /add note/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/title/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/content/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /add note/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to notes/i })).toHaveAttribute('href', '/')
  })

  it('shows error toast and does not call API when both title and content are empty or whitespace', async () => {
    renderCreateNote()

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: '   ' } })
    fireEvent.change(screen.getByLabelText(/content/i), { target: { value: '  ' } })
    fireEvent.submit(screen.getByRole('button', { name: /add note/i }).closest('form'))

    expect(toast.error).toHaveBeenCalledWith('All fields are required!')
    expect(api.post).not.toHaveBeenCalled()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('shows loading state while submitting and navigates home on success', async () => {
    let resolvePost
    api.post.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve
        })
    )

    renderCreateNote()

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Meeting Notes' } })
    fireEvent.change(screen.getByLabelText(/content/i), { target: { value: 'Discuss Q4 roadmap' } })
    fireEvent.click(screen.getByRole('button', { name: /add note/i }))

    expect(api.post).toHaveBeenCalledWith('/notes', {
      title: 'Meeting Notes',
      content: 'Discuss Q4 roadmap',
    })

    const loadingBtn = screen.getByRole('button', { name: /adding note\.\.\./i })
    expect(loadingBtn).toBeDisabled()

    resolvePost({ data: { id: 1 } })

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Note added successfully.')
      expect(mockNavigate).toHaveBeenCalledWith('/')
    })

    expect(screen.getByRole('button', { name: /add note/i })).toBeEnabled()
  })

  it('shows error toast and re-enables submit button when API request fails', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    api.post.mockRejectedValueOnce(new Error('Network error'))

    renderCreateNote()

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Draft' } })
    fireEvent.change(screen.getByLabelText(/content/i), { target: { value: 'Some text' } })
    fireEvent.click(screen.getByRole('button', { name: /add note/i }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to add note')
      expect(mockNavigate).not.toHaveBeenCalled()
      expect(screen.getByRole('button', { name: /add note/i })).toBeEnabled()
    })

    consoleSpy.mockRestore()
  })
})