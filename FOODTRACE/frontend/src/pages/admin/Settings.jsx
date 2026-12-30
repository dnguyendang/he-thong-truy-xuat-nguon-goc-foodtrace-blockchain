import { useEffect, useState } from 'react';
import { useApi } from '../../hooks/useApi';
import { put } from '../../services/api';
import { Alert, Button, Card, CardHeader, Field, Input, Loading, PageHeader, useToast } from '../../components/ui';

export default function Settings() {
  const toast = useToast();
  const { data, setData } = useApi('/admin/settings');
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF(data); }, [data]);
  if (!f) return <Loading />;
  const save = async () => {
    setBusy(true);
    try { setData(await put('/admin/settings', f)); toast('Đã lưu cấu hình'); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Cấu hình hệ thống" />
      <Card className="max-w-2xl">
        <CardHeader title="Thiết lập chung" />
        <div className="space-y-4 p-5">
          <Field label="Địa chỉ gốc của mã QR" hint={`Để trống để tự dùng địa chỉ mạng LAN: ${data.lan_url}`}>
            <Input value={f.public_base_url} placeholder={data.lan_url} onChange={(e) => setF({ ...f, public_base_url: e.target.value })} />
          </Field>
          <Alert>Để quét QR bằng điện thoại, điện thoại và máy tính cần dùng chung mạng Wi-Fi. Nếu Windows hỏi quyền tường lửa cho Node.js, hãy chọn cho phép.</Alert>
          <Field label="Cảnh báo trước hạn sử dụng (ngày)">
            <Input type="number" min="0" max="60" value={f.expiry_warning_days} onChange={(e) => setF({ ...f, expiry_warning_days: e.target.value })} />
          </Field>
          <Button loading={busy} onClick={save}>Lưu cấu hình</Button>
        </div>
      </Card>
    </>
  );
}
