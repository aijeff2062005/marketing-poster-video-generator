import { useCallback, useState } from 'react';
import type { Platform } from '../domain/models';

export type ContentType = 'article' | 'poster' | 'video' | 'email' | 'brochure' | 'leaflet';
export type ContentStatus = 'draft' | 'review' | 'approved' | 'exp';

export interface MasterPlan {
  id: string;
  name: string;
  from: string;
  to: string;
  status: 'active' | 'draft';
  campaignsCount: number;
  leads: number;
  leadTarget: number;
  spentM: number;
  budgetM: number;
  owner: string;
}

export interface CampaignItem {
  id: string;
  planId: string;
  name: string;
  topic: string;
  aud: string;
  from: string;
  to: string;
  target: number;
  on: boolean;
  owner: string;
  channels: Platform[];
}

export interface ContentItem {
  id: string;
  type: ContentType;
  title: string;
  campId: string;
  status: ContentStatus;
  by: string;
  at: string;
  exp?: string;
  tags: string[];
  aiLabeled: boolean;
  body: string;
  firstComment?: string;
}

export interface AudienceItem {
  id: string;
  name: string;
  source: 'Smart CRM' | 'Nhập ngoài';
  desc: string;
  total: number;
  emailOk: number;
  zaloOk: number;
  smsOk: number;
}

export interface LeadItem {
  id: string;
  name: string;
  phone: string;
  email: string;
  src: string;
  prog: string;
  campId: string;
  sentiment: 'pos' | 'neu' | 'neg';
  score: number;
  crm: boolean;
  stage: string;
}

const INITIAL_PLANS: MasterPlan[] = [
  { id: 'mp1', name: 'Kế hoạch tuyển sinh đại học 2027', from: '01/12/2026', to: '31/08/2027', status: 'active', campaignsCount: 4, leads: 102, leadTarget: 400, spentM: 14.2, budgetM: 60, owner: 'TH' },
  { id: 'mp2', name: 'Kế hoạch Open Day 17/01/2027', from: '08/12/2026', to: '17/01/2027', status: 'active', campaignsCount: 4, leads: 39, leadTarget: 120, spentM: 2.6, budgetM: 25, owner: 'QN' },
  { id: 'mp3', name: 'Kế hoạch tuyển sinh thạc sĩ 2027', from: '03/12/2026', to: '15/02/2027', status: 'active', campaignsCount: 3, leads: 8, leadTarget: 60, spentM: 2.9, budgetM: 15, owner: 'MC' },
];

const INITIAL_CAMPS: CampaignItem[] = [
  { id: 'c1', planId: 'mp1', name: 'Tuyển sinh đại học 2027', topic: 'Tuyển sinh', aud: 'Học sinh lớp 12', from: '2026-12-01', to: '2027-08-31', target: 400, on: true, owner: 'Nguyễn Thu Hà', channels: ['fb', 'ig', 'tt', 'yt', 'zalo'] },
  { id: 'c2', planId: 'mp2', name: 'Open Day 17/01/2027', topic: 'Open Day', aud: 'Học sinh lớp 12', from: '2026-12-08', to: '2027-01-17', target: 120, on: true, owner: 'Trần Quốc Nam', channels: ['fb', 'ig', 'tt', 'zalo'] },
  { id: 'c4', planId: 'mp3', name: 'Thạc sĩ đợt 1 năm 2027', topic: 'Tuyển sinh', aud: 'Cử nhân, người đi làm', from: '2026-12-03', to: '2027-02-15', target: 60, on: true, owner: 'Lê Minh Châu', channels: ['fb', 'li'] },
  { id: 'c3', planId: 'mp1', name: 'Học bổng Tài năng 2027', topic: 'Học bổng', aud: 'Phụ huynh', from: '2027-01-05', to: '2027-02-28', target: 80, on: false, owner: 'Nguyễn Thu Hà', channels: ['fb', 'zalo'] },
];

const INITIAL_AUDIENCES: AudienceItem[] = [
  { id: 'a1', name: 'Học sinh 12 quan tâm CNTT - TP.HCM', source: 'Smart CRM', desc: 'Lọc theo ngành CNTT, có tương tác 30 ngày qua', total: 1420, emailOk: 1180, zaloOk: 960, smsOk: 1310 },
  { id: 'a2', name: 'Phụ huynh đăng ký Open Day', source: 'Smart CRM', desc: 'Đã đồng ý nhận thông tin sự kiện', total: 480, emailOk: 390, zaloOk: 410, smsOk: 465 },
  { id: 'a3', name: 'Danh sách THPT đối tác 2027', source: 'Nhập ngoài', desc: 'Import từ file Excel tuyển sinh', total: 850, emailOk: 720, zaloOk: 0, smsOk: 810 },
];

const INITIAL_LEADS: LeadItem[] = [
  { id: 'L101', name: 'Nguyễn Minh An', phone: '0900 000 101', email: 'minhan@vidu.example', src: 'Form', prog: 'Công nghệ thông tin', campId: 'c1', sentiment: 'pos', score: 85, crm: true, stage: 'Quan tâm' },
  { id: 'L102', name: 'Trần Gia Hân', phone: '0900 000 102', email: 'giahan@vidu.example', src: 'Bình luận', prog: 'Marketing', campId: 'c2', sentiment: 'pos', score: 70, crm: false, stage: 'Mới' },
  { id: 'L103', name: 'Lê Quốc Dũng', phone: '0900 000 103', email: 'quocdung@vidu.example', src: 'Inbox', prog: 'Quản trị kinh doanh', campId: 'c1', sentiment: 'neu', score: 55, crm: false, stage: 'Mới' },
  { id: 'L104', name: 'Phạm Ngọc Linh', phone: '0900 000 104', email: 'ngoclinh@vidu.example', src: 'Email', prog: 'Thạc sĩ QTKD', campId: 'c4', sentiment: 'neg', score: 40, crm: true, stage: 'Đã liên hệ' },
];

export function useCampaignStore() {
  const [plans, setPlans] = useState<MasterPlan[]>(INITIAL_PLANS);
  const [camps, setCamps] = useState<CampaignItem[]>(INITIAL_CAMPS);
  const [contents, setContents] = useState<ContentItem[]>([]);
  const [audiences, setAudiences] = useState<AudienceItem[]>(INITIAL_AUDIENCES);
  const [leads, setLeads] = useState<LeadItem[]>(INITIAL_LEADS);

  const addContent = useCallback((item: Omit<ContentItem, 'id' | 'at'>) => {
    const created: ContentItem = { ...item, id: `n_${Date.now()}`, at: new Date().toISOString().slice(0, 16) };
    setContents((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateContentStatus = useCallback((id: string, status: ContentStatus) => {
    setContents((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
  }, []);

  const deleteContent = useCallback((id: string) => {
    setContents((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const toggleCampaign = useCallback((id: string) => {
    setCamps((prev) => prev.map((c) => (c.id === id ? { ...c, on: !c.on } : c)));
  }, []);

  const addCampaign = useCallback((c: Omit<CampaignItem, 'id'>) => {
    setCamps((prev) => [{ ...c, id: `c_${Date.now()}` }, ...prev]);
  }, []);

  const pushLeadToCrm = useCallback((id: string) => {
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, crm: true, stage: 'Đã liên hệ' } : l)));
  }, []);

  const addAudience = useCallback((a: Omit<AudienceItem, 'id'>) => {
    setAudiences((prev) => [{ ...a, id: `a_${Date.now()}` }, ...prev]);
  }, []);

  const addPlan = useCallback((p: Omit<MasterPlan, 'id'>) => {
    setPlans((prev) => [{ ...p, id: `mp_${Date.now()}` }, ...prev]);
  }, []);

  return {
    plans,
    camps,
    contents,
    audiences,
    leads,
    addContent,
    updateContentStatus,
    deleteContent,
    toggleCampaign,
    addCampaign,
    pushLeadToCrm,
    addAudience,
    addPlan,
  };
}
