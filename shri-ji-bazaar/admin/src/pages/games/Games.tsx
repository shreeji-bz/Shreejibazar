import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Search, Power, PowerOff, MoreHorizontal } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fetchGames, createGame, updateGame, deleteGame, toggleGameStatus } from '../../services/game.service';
import { Button } from '../../components/common/Button';
import { Modal, Select, Input } from '../../components/common';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { setGames, setCurrentGame } from '../../store/game.slice';
import type { Game } from '../../types/game.types';

import { uploadBannerImage } from '../../services/banner.service';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'maintenance', label: 'Maintenance' },
];

const EMPTY_FORM = {
  name: '',
  slug: '',
  description: '',
  image: '',
  openingTime: '',
  closingTime: '',
  resultTime: '',
  status: 'active' as 'active' | 'inactive' | 'maintenance',
  isPopular: false,
};

export const Games = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const games = useSelector((state: RootState) => state.games.list);
  const current = useSelector((state: RootState) => state.games.current);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalGames, setTotalGames] = useState(0);
  const pageSize = 25;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [gameToDelete, setGameToDelete] = useState<Game | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadGames = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = { page: String(page), limit: String(pageSize), search: search.trim() };
      if (search.trim()) params.search = search.trim(); else delete params.search;
      if (statusFilter !== 'all') params.status = statusFilter;
      const result = (await fetchGames(params)) as any;
      if (result?.success) {
        dispatch(setGames(result.data ?? []));
        setTotalGames(Number(result.meta?.total ?? result.data?.length ?? 0));
      } else {
        throw new Error(result?.message || 'Failed to load games');
      }
    } catch (e: any) {
      setError(e.message || 'Failed to load games');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, dispatch, page, search]);

  useEffect(() => { loadGames(); }, [loadGames]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const filteredGames = games;

  const openModal = (game?: Game) => {
    setError(null);
    if (game) {
      setEditingGame(game);
      setFormData({
        name: game.name,
        slug: game.slug,
        description: game.description || '',
        image: game.image || '',
        openingTime: game.openingTime || '',
        closingTime: game.closingTime || '',
        resultTime: game.resultTime || '',
        status: game.status as 'active' | 'inactive' | 'maintenance',
        isPopular: game.isPopular,
      });
    } else {
      setEditingGame(null);
      setFormData(EMPTY_FORM);
    }
    setIsModalOpen(true);
  };

  const uploadIcon = async (file?: File) => {
    if (!file) return;
    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError('Choose an image up to 5 MB.');
      return;
    }
    setUploading(true);
    try {
      const response = await uploadBannerImage(file);
      const image = response?.data?.imageUrl;
      if (!response?.success || !image) throw new Error('The upload returned no image URL.');
      setFormData(current => ({ ...current, image }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Game icon upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.name.trim() || !formData.slug.trim() || !formData.openingTime || !formData.closingTime) {
      setError('Name, slug, opening time, and closing time are required.');
      return;
    }
    const image = formData.image.trim();
    if (image && !/^https?:\/\/[^\s/]+(?:[/?#][^\s]*)?$/i.test(image)) {
      setError('Enter a full HTTP or HTTPS image URL.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editingGame) {
        await updateGame(editingGame.id, { ...formData, image, name: formData.name.trim(), slug: formData.slug.trim() });
      } else {
        await createGame({ ...formData, image, name: formData.name.trim(), slug: formData.slug.trim() });
      }
      setIsModalOpen(false);
      await loadGames();
    } catch (e: any) {
      setError(e.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!gameToDelete || deletingId) return;
    const game = gameToDelete;
    setDeletingId(game.id);
    setError(null);
    try {
      const response = await deleteGame(game.id) as any;
      if (response?.success === false) throw new Error(response.message || 'Game deletion failed');
      if (current?.id === game.id) dispatch(setCurrentGame(null));
      setGameToDelete(null);
      setToast({ type: 'success', text: `${game.name} was deleted.` });
      await loadGames();
    } catch (e: any) {
      setToast({ type: 'error', text: e.message || 'Could not delete game.' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleRowClick = (game: Game) => {
    dispatch(setCurrentGame(game));
    navigate(`/games/${game.id}`);
  };

  const handleToggleStatus = async (game: Game, e: React.MouseEvent) => {
    e.stopPropagation();
    const newStatus = game.status === 'active' ? 'inactive' : 'active';
    if (!confirm(`Set ${game.name} to ${newStatus}?`)) return;
    setTogglingId(game.id);
    try {
      await toggleGameStatus(game.id, newStatus);
      await loadGames();
    } catch (err: any) {
      setError(err?.message || 'Failed to update status');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-bold text-text-primary">Games</h1><p className="mt-1 text-sm text-text-muted">{totalGames} games · {games.filter(g=>g.status==='active').length} active on this page · {games.filter(g=>g.isPopular).length} popular</p></div>
        <Button onClick={() => openModal()} className="min-h-10 w-full sm:w-auto">
          <Plus size={16} className="mr-1.5" />
          Add Game
        </Button>
      </div>

      {toast && <div role="status" className={`fixed right-5 top-5 z-[70] flex max-w-[min(92vw,28rem)] items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl ${toast.type === 'success' ? 'border-success/30 bg-card text-success' : 'border-error/30 bg-card text-error'}`}>
        <span>{toast.text}</span>
        <button type="button" onClick={() => setToast(null)} className="ml-auto rounded px-2 py-1 text-text-muted hover:bg-card-secondary" aria-label="Dismiss notification">×</button>
      </div>}
      {error && !isModalOpen && <div role="alert" className="mb-4 rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</div>}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <Input
            placeholder="Search games..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onChange={(e) => {setStatusFilter(e.target.value);setPage(1);}} className="w-full sm:w-44">
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </Select>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-card-secondary">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-text-muted">Game</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">Slug</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">Opening</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">Closes · Result</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">Popular</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">Status</th>
              <th className="px-4 py-3 text-right font-medium text-text-muted">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading && filteredGames.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-text-muted">Loading games...</td></tr>
            ) : filteredGames.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-text-muted">No games found</td></tr>
            ) : (
              filteredGames.map((game) => (
                <tr
                  key={game.id}
                  onClick={() => handleRowClick(game)}
                  className={`hover:bg-card-secondary/50 cursor-pointer ${current?.id === game.id ? 'bg-gold/5' : ''}`}
                >
                  <td className="px-4 py-3 font-medium text-text-primary">{game.image && <img src={game.image} alt="" className="mr-2 inline-block h-8 w-8 rounded object-cover align-middle"/>}{game.name}<span className="block max-w-56 truncate text-xs font-normal text-text-muted">{game.description || game.slug}</span></td>
                  <td className="px-4 py-3 font-mono text-xs text-text-muted">{game.slug}</td>
                  <td className="px-4 py-3 tabular-nums">{game.openingTime || '—'}</td>
                  <td className="px-4 py-3 tabular-nums">{game.closingTime || '—'}<span className="block text-xs text-text-muted">Result {game.resultTime || '—'}</span></td>
                  <td className="px-4 py-3">{game.isPopular ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      game.status === 'active' ? 'bg-success/15 text-success' :
                      game.status === 'maintenance' ? 'bg-gold/15 text-gold' :
                      'bg-text-muted/15 text-text-muted'
                    }`}>
                      {game.status}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                    <details className="relative inline-block text-left">
                      <summary aria-label={`Actions for ${game.name}`} title="Game actions" className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-card-secondary hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold [&::-webkit-details-marker]:hidden">
                        <MoreHorizontal size={19} />
                      </summary>
                      <div className="absolute right-0 z-20 mt-2 w-48 rounded-xl border border-border bg-card p-2 shadow-xl">
                        <button type="button" disabled={togglingId === game.id} onClick={(e) => { e.currentTarget.closest('details')?.removeAttribute('open'); void handleToggleStatus(game, e); }} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-text-primary hover:bg-card-secondary disabled:opacity-50">
                          {game.status === 'active' ? <PowerOff size={16}/> : <Power size={16}/>} {togglingId === game.id ? 'Updating…' : game.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button type="button" onClick={(e) => { e.currentTarget.closest('details')?.removeAttribute('open'); openModal(game); }} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-text-primary hover:bg-card-secondary"><Pencil size={16}/>Edit game</button>
                        <button type="button" disabled={!!deletingId} onClick={(e) => { e.currentTarget.closest('details')?.removeAttribute('open'); setToast(null); setGameToDelete(game); }} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-error hover:bg-error/10 disabled:opacity-50"><Trash2 size={16}/>Delete game</button>
                      </div>
                    </details>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 text-sm"><span>Showing {filteredGames.length} of {totalGames} games · Page {page}</span><div className="flex gap-2"><Button variant="outline" disabled={page<=1||loading} onClick={()=>setPage(v=>v-1)}>Previous</Button><Button variant="outline" disabled={loading||filteredGames.length<pageSize||page*pageSize>=totalGames} onClick={()=>setPage(v=>v+1)}>Next</Button></div></div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => !uploading && !saving && setIsModalOpen(false)} title={editingGame ? 'Edit Game' : 'Add Game'} panelClassName="max-w-3xl">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm text-text-secondary mb-1">Name</label>
            <Input required value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} />
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-1">Slug</label>
            <Input required value={formData.slug} onChange={(e) => setFormData({...formData, slug: e.target.value})} />
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-1">Description</label>
            <Input value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} />
          </div>
          <div className="sm:row-span-2">
            <label htmlFor="game-icon-file" className="block text-sm text-text-secondary mb-1">Game icon</label>
            <input id="game-icon-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif"
              disabled={saving || uploading} className="block w-full rounded-lg border border-border bg-card-secondary p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-gold file:px-3 file:py-2 file:font-medium file:text-text-primary" onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                void uploadIcon(file);
              }} />
            <label htmlFor="game-icon-url" className="block mt-2 text-sm text-text-secondary">Icon URL</label>
            <Input id="game-icon-url" value={formData.image} disabled={saving || uploading}
              onChange={e => setFormData({ ...formData, image: e.target.value })} placeholder="https://…" />
            {uploading && <p role="status">Uploading icon…</p>}
            {/^https?:\/\//i.test(formData.image) && <img src={formData.image} alt="Game icon preview"
              width={48} height={48} className="mt-2 h-12 w-12 rounded-lg object-contain" />}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
            <div>
              <label className="block text-sm text-text-secondary mb-1">Opening Time</label>
              <Input required type="time" value={formData.openingTime} onChange={(e) => setFormData({...formData, openingTime: e.target.value})} />
            </div>
            <div>
              <label className="block text-sm text-text-secondary mb-1">Closing Time</label>
              <Input required type="time" value={formData.closingTime} onChange={(e) => setFormData({...formData, closingTime: e.target.value})} />
            </div>
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-1">Result Time</label>
            <Input type="time" value={formData.resultTime} onChange={(e) => setFormData({...formData, resultTime: e.target.value})} />
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-card-secondary px-3 py-2">
            <input
              id="isPopular"
              type="checkbox"
              checked={formData.isPopular}
              onChange={(e) => setFormData({...formData, isPopular: e.target.checked})}
              className="rounded border-border"
            />
            <label htmlFor="isPopular" className="text-sm text-text-secondary">Popular Game</label>
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-1">Status</label>
            <Select value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value as 'active' | 'inactive' | 'maintenance'})}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="maintenance">Maintenance</option>
            </Select>
          </div>
          {error && <p role="alert" className="rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error sm:col-span-2">{error}</p>}
          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:col-span-2 sm:flex-row sm:justify-end"><Button variant="outline" disabled={saving || uploading} onClick={() => setIsModalOpen(false)}>Cancel</Button><Button onClick={handleSubmit} disabled={saving || uploading} className="min-h-10 w-full sm:w-auto">{saving ? 'Saving…' : editingGame ? 'Update game' : 'Create game'}</Button></div>
        </div>
      </Modal>

      <Modal isOpen={!!gameToDelete} onClose={() => !deletingId && setGameToDelete(null)} title="Delete game?">
        <div className="space-y-4">
          <p className="text-sm leading-6 text-text-secondary">
            Delete <span className="font-semibold text-text-primary">{gameToDelete?.name}</span> from the game list? Existing rounds and wager history will be retained.
          </p>
          {toast?.type === 'error' && <div role="alert" className="rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{toast.text}</div>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={!!deletingId} onClick={() => setGameToDelete(null)}>Cancel</Button>
            <Button disabled={!!deletingId} onClick={() => void handleDelete()} className="bg-error text-white hover:bg-error/90">
              {deletingId ? 'Deleting…' : 'Delete game'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Games;
