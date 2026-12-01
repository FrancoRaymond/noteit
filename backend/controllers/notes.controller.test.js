import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
}));

vi.mock('../config/db.js', () => ({
  query: mocks.query,
}));

import {
  getNotes,
  getNoteById,
  createNote,
  updateNote,
  deleteNote,
} from './notes.controller.js';

function createMockRes() {
  const res = {
    statusCode: null,
    body: null,
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockImplementation((code) => {
    res.statusCode = code;
    return res;
  });
  res.json.mockImplementation((payload) => {
    res.body = payload;
    return res;
  });
  return res;
}

describe('notes.controller', () => {
  let req;
  let res;
  let errorSpy;

  beforeEach(() => {
    vi.clearAllMocks();
    req = { params: {}, body: {} };
    res = createMockRes();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  describe('getNotes', () => {
    it('returns 200 with all notes', async () => {
      const notes = [{ id: 1, title: 'First', content: 'Body' }];
      mocks.query.mockResolvedValueOnce({ rows: notes });

      await getNotes(req, res);

      expect(mocks.query).toHaveBeenCalledTimes(1);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(notes);
    });

    it('returns 500 when query fails', async () => {
      const dbError = new Error('DB down');
      mocks.query.mockRejectedValueOnce(dbError);

      await getNotes(req, res);

      expect(errorSpy).toHaveBeenCalledWith('Error in getNotes controller', dbError);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: 'Error getting notes' });
    });
  });

  describe('getNoteById', () => {
    it('returns 200 with the matching note', async () => {
      const note = { id: '42', title: 'Test', content: 'Content' };
      req.params = { id: '42' };
      mocks.query.mockResolvedValueOnce({ rows: [note] });

      await getNoteById(req, res);

      expect(mocks.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id = $1'),
        ['42']
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(note);
    });

    it('returns 404 when no note is found', async () => {
      req.params = { id: '999' };
      mocks.query.mockResolvedValueOnce({ rows: [] });

      await getNoteById(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: 'Note not found' });
    });

    it('returns 500 when query fails', async () => {
      req.params = { id: '42' };
      const dbError = new Error('Query failed');
      mocks.query.mockRejectedValueOnce(dbError);

      await getNoteById(req, res);

      expect(errorSpy).toHaveBeenCalledWith('Error in getNoteById controller', dbError);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: 'Error getting note' });
    });
  });

  describe('createNote', () => {
    it('inserts note and returns 201', async () => {
      req.body = { title: 'New Note', content: 'Details' };
      mocks.query.mockResolvedValueOnce({ rowCount: 1 });

      await createNote(req, res);

      expect(mocks.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO notes'),
        ['New Note', 'Details']
      );
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: 'New note created successfully',
      });
    });

    it('returns 500 when insert fails', async () => {
      req.body = { title: 'New Note', content: 'Details' };
      const dbError = new Error('Insert failed');
      mocks.query.mockRejectedValueOnce(dbError);

      await createNote(req, res);

      expect(errorSpy).toHaveBeenCalledWith('Error in createNote controller', dbError);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: 'Error creating note' });
    });
  });

  describe('updateNote', () => {
    it('updates note and returns 200 when found', async () => {
      req.params = { id: '7' };
      req.body = { title: 'Updated', content: 'Updated body' };
      mocks.query.mockResolvedValueOnce({ rows: [{ id: '7' }] });

      await updateNote(req, res);

      expect(mocks.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE notes'),
        ['Updated', 'Updated body', '7']
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Note updated successfully',
      });
    });

    it('returns 404 when note does not exist', async () => {
      req.params = { id: '7' };
      req.body = { title: 'Updated', content: 'Updated body' };
      mocks.query.mockResolvedValueOnce({ rows: [] });

      await updateNote(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: 'Note not found' });
    });

    it('returns 500 when update fails', async () => {
      req.params = { id: '7' };
      req.body = { title: 'Updated', content: 'Updated body' };
      const dbError = new Error('Update failed');
      mocks.query.mockRejectedValueOnce(dbError);

      await updateNote(req, res);

      expect(errorSpy).toHaveBeenCalledWith('Error in updateNote controller', dbError);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: 'Error updating note' });
    });
  });

  describe('deleteNote', () => {
    it('deletes note and returns 200 when found', async () => {
      req.params = { id: '7' };
      mocks.query.mockResolvedValueOnce({ rows: [{ id: '7' }] });

      await deleteNote(req, res);

      expect(mocks.query).toHaveBeenCalledWith(
        expect.stringContaining('DELETE FROM notes'),
        ['7']
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Note deleted successfully',
      });
    });

    it('returns 404 when note does not exist', async () => {
      req.params = { id: '7' };
      mocks.query.mockResolvedValueOnce({ rows: [] });

      await deleteNote(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: 'Note not found' });
    });

    it('returns 500 when delete fails', async () => {
      req.params = { id: '7' };
      const dbError = new Error('Delete failed');
      mocks.query.mockRejectedValueOnce(dbError);

      await deleteNote(req, res);

      expect(errorSpy).toHaveBeenCalledWith('Error in deleteNote controller', dbError);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: 'Error deleting note' });
    });
  });
});