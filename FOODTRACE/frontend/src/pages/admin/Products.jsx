import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { post, put } from '../../services/api';
import { ImageUpload } from '../../components/Common';
import { Alert, Badge, Button, Card, Field, Input, Loading, Modal, PageHeader, Table, Td, Textarea, Thumb, useToast } from '../../components/ui';

const blank = { name: '', category: '', unit: 'kg', description: '', image_url: '', shelf_life_days: 7, is_active: true };

export default function Products() {
  const toast = useToast();
  const { data, error, reload } = useApi('/admin/products');
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true);
    try {
      if (f.id) await put(`/admin/products/${f.id}`, f); else await post('/admin/products', f);
      toast('Đã lưu sản phẩm'); setF(null); reload();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const cats = [...new Set((data || []).map((p) => p.category))];
  return (
    <>
      <PageHeader title="Danh mục sản phẩm" desc="Các loại nguyên liệu và thành phẩm được sử dụng trong hệ thống." action={<Button onClick={() => setF(blank)}><Plus className="h-4 w-4" />Thêm sản phẩm</Button>} />
      {error && <Alert tone="danger">{error}</Alert>}
      <Card>
        {!data ? <Loading /> : (
          <Table head={['Sản phẩm', 'Nhóm', 'Đơn vị', 'Hạn dùng mặc định', 'Trạng thái', '']}>
            {data.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <Td><div className="flex items-center gap-3"><Thumb src={p.image_url} /><div><div className="font-medium text-slate-900">{p.name}</div><div className="text-xs text-slate-500">{p.code} · {p.description}</div></div></div></Td>
                <Td>{p.category}</Td>
                <Td>{p.unit}</Td>
                <Td>{p.shelf_life_days} ngày</Td>
                <Td>{p.is_active ? <Badge className="bg-emerald-100 text-emerald-800">Đang dùng</Badge> : <Badge className="bg-slate-100 text-slate-600">Ngừng dùng</Badge>}</Td>
                <Td className="text-right"><Button size="icon" variant="ghost" title="Sửa" onClick={() => setF(p)}><Pencil className="h-4 w-4" /></Button></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {f && (
        <Modal open onClose={() => setF(null)} title={f.id ? `Sửa ${f.code}` : 'Thêm sản phẩm'} footer={<Button loading={busy} onClick={save}>Lưu</Button>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tên sản phẩm" required className="col-span-2"><Input value={f.name} onChange={set('name')} /></Field>
            <Field label="Nhóm" required><Input list="cats" value={f.category} onChange={set('category')} /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></Field>
            <Field label="Đơn vị tính" required><Input value={f.unit} onChange={set('unit')} /></Field>
            <Field label="Hạn dùng mặc định (ngày)" className="col-span-2"><Input type="number" min="1" value={f.shelf_life_days} onChange={set('shelf_life_days')} /></Field>
            <Field label="Mô tả" className="col-span-2"><Textarea rows={2} value={f.description} onChange={set('description')} /></Field>
            <div className="col-span-2"><ImageUpload value={f.image_url} onChange={(image_url) => setF((p) => ({ ...p, image_url }))} /></div>
            <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} />Đang sử dụng</label>
          </div>
        </Modal>
      )}
    </>
  );
}
