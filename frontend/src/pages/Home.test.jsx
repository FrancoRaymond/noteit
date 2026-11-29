import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import toast from 'react-hot-toast'
import api from '../lib/axios.js'
import Home from './Home'

vi.mock('react-hot-toast', () => ({
  default: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

vi.mock('../lib/axios.js', () => ({
  default: {
    get: vi.fn(),
  },
}))

vi.mock('../components/RateLimitedUi.jsx', () => ({
  default: () => <div data-testid="rate-limited-ui">Rate Limited</div>,
}))

vi.mock('../components/NoteCard.jsx', () => ({
  default: ({ note }) => <div data-testid="note-card">{note.title}</div>,
}))

vi.mock('../components/NoNotesFound.jsx', () => ({
  default: () => <div data-testid="no-notes-found">No Notes Found</div>,
}))

describe('Home', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows loading indicator while fetching notes', () => {
    api.get.mockImplementationOnce(() => new Promise(() => {}))

    render(<Home />)

    expect(screen.getByText(/loading notes/i)).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('/notes')
  })

  it('renders notes when API request succeeds', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        { id: 1, title: 'First Note', content: 'Hello' },
        { id: 2, title: 'Second Note', content: 'World' },
      ],
    })

    render(<Home />)

    await waitFor(() => {
      expect(screen.queryByText(/loading notes/i)).not.toBeInTheDocument()
      expect(screen.getAllByTestId('note-card')).toHaveLength(2)
      expect(screen.getByText('First Note')).toBeInTheDocument()
      expect(screen.getByText('Second Note')).toBeInTheDocument()
    })

    expect(screen.queryByTestId('no-notes-found')).not.toBeInTheDocument()
    expect(screen.queryByTestId('rate-limited-ui')).not.toBeInTheDocument()
  })

  it('renders NoNotesFound when API returns an empty list', async () => {
    api.get.mockResolvedValueOnce({ data: [] })

    render(<Home />)

    await waitFor(() => {
      expect(screen.queryByText(/loading notes/i)).not.toBeInTheDocument()
      expect(screen.getByTestId('no-notes-found')).toBeInTheDocument()
    })

    expect(screen.queryByTestId('note-card')).not.toBeInTheDocument()
  })

  it('renders RateLimitedUi on 429 response', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    api.get.mockRejectedValueOnce({
      response: { status: 429 },
    })

    render(<Home />)

    await waitFor(() => {
      expect(screen.getByTestId('rate-limited-ui')).toBeInTheDocument()
    })

    expect(toast.error).not.toHaveBeenCalled()
    expect(screen.queryByTestId('no-notes-found')).not.toBeInTheDocument()
    consoleSpy.mockRestore()
  })

  it('shows error toast and NoNotesFound on non-429 error', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    api.get.mockRejectedValueOnce({
      response: { status: 500 },
    })

    render(<Home />)

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to load notes')
      expect(screen.getByTestId('no-notes-found')).toBeInTheDocument()
    })

    expect(screen.queryByTestId('rate-limited-ui')).not.toBeInTheDocument()
    consoleSpy.mockRestore()
  })
})