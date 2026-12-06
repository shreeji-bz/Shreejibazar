import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import { getBanners, createBanner, updateBanner, deleteBanner } from '../../services/authService';
import { uploadBannerImage } from '../../services/banner.service';
import { Button } from '../../components/common/Button';
import { Modal, Input } from '../../components/common';
import { TableRow, TableCell } from '../../components/common/Table';

interface Banner {
  id: string;
  title: string;
  image: string;
  description?: string;
  action: string;
  action_value?: string;
  status: string;
  sort_order?: number;
}

const emptyForm = {
  title: '', image: '', description: '', action: '', actionValue: '', sortOrder: 0, status: 'active',
};

export const Banners = () => {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [formData, setFormData] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response: any = await getBanners();
      if (!response?.success) throw new Error(response?.message || 'Failed to load banners');
      setBanners(Array.isArray(response.data) ? response.data : []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load banners');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const openCreate = () => {
    setEditingBanner(null);
    setFormData({ ...emptyForm });
    setError(null);
    setIsModalOpen(true);
  };

  const openEdit = (banner: Banner) => {
    setEditingBanner(banner);
    setFormData({
      title: banner.title || '',
      image: banner.image || '',
      description: banner.description || '',
      action: banner.action || '',
      actionValue: banner.action_value || '',
      sortOrder: banner.sort_order || 0,
      status: banner.status || 'active',
    });
    setError(null);
    setIsModalOpen(true);
  };

  const handleImageUpload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const response: any = await uploadBannerImage(file);
      const image = response?.data?.imageUrl;
      if (!response?.success || !image) throw new Error(response?.message || 'Image upload did not return a URL');
      setFormData((current) => ({ ...current, image }));
    } catch (e: any) {
      setError(e?.message || 'Banner image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.title.trim() || !formData.image.trim()) {
      setError('Add a title and upload or provide a banner image.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = { ...formData, title: formData.title.trim(), image: formData.image.trim() };
      if (editingBanner) await updateBanner(editingBanner.id, payload);
      else await createBanner(payload);
      setIsModalOpen(false);
      await load();
    } catch (e: any) {
      setError(e?.message || 'Failed to save banner');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (banner: Banner) => {
    const status = banner.status === 'active' ? 'inactive' : 'active';
    try {
      await updateBanner(banner.id, { status });
      await load();
    } catch (e: any) {
      setError(e?.message || 'Failed to update banner status');
    }
  };

  const removeBanner = async (banner: Banner) => {
    if (!window.confirm(`Deactivate banner “${banner.title}”?`)) return;
    try {
      await deleteBanner(banner.id);
      await load();
    } catch (e: any) {
      setError(e?.message || 'Failed to remove banner');
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Home Banners</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={15} className="mr-1.5" />Refresh
          </Button>
          <Button onClick={openCreate}><Plus size={16} className="mr-1.5" />Add Banner</Button>
        </div>
      </div>
      {error && <div className="mb-4 rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</div>}

      <div className="bg-card border border-border rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-card-secondary">
            <tr>
              <th className="px-4 py-3 text-left text-text-muted">Preview</th>
              <th className="px-4 py-3 text-left text-text-muted">Title</th>
              <th className="px-4 py-3 text-left text-text-muted">Tap Action</th>
              <th className="px-4 py-3 text-left text-text-muted">Status</th>
              <th className="px-4 py-3 text-left text-text-muted">Order</th>
              <th className="px-4 py-3 text-right text-text-muted">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading && <TableRow><TableCell colSpan={6} className="py-8 text-center text-text-muted">Loading banners…</TableCell></TableRow>}
            {!loading && banners.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-text-muted">No banners found.</TableCell></TableRow>}
            {!loading && banners.map((banner) => (
              <TableRow key={banner.id}>
                <TableCell>
                  {banner.image ? <img src={banner.image} alt={banner.title} className="h-12 w-20 rounded-md bg-card-secondary object-contain" /> : '—'}
                </TableCell>
                <TableCell>
                  <div className="font-medium">{banner.title}</div>
                  {banner.description && <div className="max-w-xs truncate text-xs text-text-muted">{banner.description}</div>}
                </TableCell>
                <TableCell>{banner.action || 'No action'}</TableCell>
                <TableCell>{banner.status}</TableCell>
                <TableCell>{banner.sort_order ?? 0}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEdit(banner)}><Pencil size={14} /></Button>
                    <Button variant="outline" size="sm" onClick={() => void toggleStatus(banner)}>{banner.status === 'active' ? 'Deactivate' : 'Activate'}</Button>
                    <Button variant="outline" size="sm" onClick={() => void removeBanner(banner)}><Trash2 size={14} /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => !saving && setIsModalOpen(false)} title={editingBanner ? 'Edit Home Banner' : 'Add Home Banner'}>
        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-1">
          <Input label="Title" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
          <div>
            <Input
              label="Upload image (JPG, PNG, WebP, GIF · max 5 MB)"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => void handleImageUpload(e.target.files?.[0])}
              disabled={uploading || saving}
            />
            {uploading && <p className="mt-1 text-xs text-text-muted"><Upload size={12} className="mr-1 inline" />Uploading image…</p>}
          </div>
          <Input label="Image URL (or upload above)" value={formData.image} onChange={(e) => setFormData({ ...formData, image: e.target.value })} />
          {formData.image && <img src={formData.image} alt="Banner preview" className="max-h-40 w-full rounded-lg bg-card-secondary object-contain" />}
          <Input label="Description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
          <label className="block text-sm text-text-secondary">
            Tap action
            <select value={formData.action} onChange={(e) => setFormData({ ...formData, action: e.target.value })} className="mt-1 w-full rounded-lg border border-border bg-card-secondary px-4 py-2.5 text-sm text-text-primary">
              <option value="">No action</option>
              <option value="web">Open website</option>
              <option value="deep_link">Open app page</option>
              <option value="game">Open game</option>
            </select>
          </label>
          {formData.action && <Input label={formData.action === 'game' ? 'Game ID or slug' : formData.actionValue ? 'Action value' : 'URL or app route'} value={formData.actionValue} onChange={(e) => setFormData({ ...formData, actionValue: e.target.value })} placeholder={formData.action === 'deep_link' ? '/wallet' : formData.action === 'game' ? 'game-id-or-slug' : 'https://example.com'} />}
          <Input label="Sort order" type="number" value={formData.sortOrder} onChange={(e) => setFormData({ ...formData, sortOrder: Number(e.target.value) || 0 })} />
          {editingBanner && (
            <label className="block text-sm text-text-secondary">
              Status
              <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="mt-1 w-full rounded-lg border border-border bg-card-secondary px-4 py-2.5 text-sm text-text-primary">
                <option value="active">Active</option><option value="inactive">Inactive</option>
              </select>
            </label>
          )}
          {error && <div className="rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</div>}
          <Button onClick={() => void handleSubmit()} disabled={saving || uploading} className="w-full">{saving ? 'Saving…' : editingBanner ? 'Save Changes' : 'Create Banner'}</Button>
        </div>
      </Modal>
    </div>
  );
};

export default Banners;
