import React from 'react';
import type { DatabaseUser } from '../../services/db';
import { TrainerSignature } from '../courses/TrainerSignature';
import { CertificateDocument } from '../courses/CertificateDocument';

interface CertificateTemplateViewProps {
  users: DatabaseUser[];
  currentUserId: string;
  organizationCode: 'KA' | 'KC';
  certHeader: string;
  setCertHeader: (val: string) => void;
  trainerSig: string;
  setTrainerSig: (val: string) => void;
  adminSig: string;
  setAdminSig: (val: string) => void;
  sampleRecipient: string;
  setSampleRecipient: (val: string) => void;
  sampleCourseTitle: string;
  setSampleCourseTitle: (val: string) => void;
}

export const CertificateTemplateView: React.FC<CertificateTemplateViewProps> = ({
  users,
  currentUserId,
  organizationCode,
  certHeader,
  setCertHeader,
  trainerSig,
  setTrainerSig,
  adminSig,
  setAdminSig,
  sampleRecipient,
  setSampleRecipient,
  sampleCourseTitle,
  setSampleCourseTitle,
}) => {
  const [trainerId, setTrainerId] = React.useState(currentUserId);
  return (
    <div className="as-split">
      <div className="as-card as-card-body">
        <h3 className="as-card-title">Certificate details</h3>
        <p className="as-card-desc" style={{ marginBottom: '1.25rem' }}>
          {organizationCode === 'KC' ? 'Uses the Koruna & Co certificate design. Changes appear in the preview.' : 'Uses the Certificate.png master design. Changes appear in the preview.'}
        </p>
        <div className="as-stack" style={{ gap: '1rem' }}>
          <div className="as-field">
            <label className="as-label" htmlFor="cert-header">Organization name</label>
            <input id="cert-header" className="as-input" value={certHeader} onChange={(e) => setCertHeader(e.target.value)} placeholder="Koruna Financial Academy" />
          </div>
          <div className="as-field">
            <label className="as-label" htmlFor="cert-signatory">Trainer signature</label>
            <select id="cert-signatory" className="as-select" value={trainerId} onChange={event => {
              setTrainerId(event.target.value);
              setTrainerSig(users.find(user => user.id === event.target.value)?.name || '');
            }}>
              <option value="">No signature</option>
              {users.filter(user => user.role === 'trainer' || user.role === 'admin' || user.role === 'super_admin').map(user => <option key={user.id} value={user.id}>{user.name}</option>)}
            </select>
            <p className="as-cell-sub">Uses the signature saved in User Directory. Issued certificates use the course creator’s signature automatically.</p>
            <label className="as-label" htmlFor="cert-trainer">Trainer name</label>
            <input id="cert-trainer" className="as-input" value={trainerSig} onChange={(e) => setTrainerSig(e.target.value)} placeholder="Course trainer name" />
          </div>
          <div className="as-field">
            <label className="as-label" htmlFor="cert-admin">Verified by</label>
            <input id="cert-admin" className="as-input" value={adminSig} onChange={(e) => setAdminSig(e.target.value)} placeholder="Global Admin" />
          </div>
          <div className="as-field">
            <label className="as-label" htmlFor="cert-name">Preview: recipient name</label>
            <input id="cert-name" className="as-input" value={sampleRecipient} onChange={(e) => setSampleRecipient(e.target.value)} placeholder="Jessica Taylor" />
          </div>
          <div className="as-field">
            <label className="as-label" htmlFor="cert-course">Preview: course title</label>
            <input id="cert-course" className="as-input" value={sampleCourseTitle} onChange={(e) => setSampleCourseTitle(e.target.value)} placeholder="Mortgage Level 2: Underwriting Processes" />
          </div>
        </div>
      </div>

      <div className="as-card as-card-body">
        <h3 className="as-card-title">Preview</h3>
        <p className="as-card-desc" style={{ marginBottom: '1rem' }}>How a certificate will look when issued.</p>
        {organizationCode === 'KC' ? <CertificateDocument organizationCode="KC" trainerProfileId={trainerId} recipientName={sampleRecipient || 'Jessica Taylor'} displayCourseTitle={sampleCourseTitle || 'Mortgage Level 2: Underwriting Processes'} displayTrainerName={trainerSig || 'Koruna Academy Trainer'} displayIssueDate="September 8, 2026" certificateId="KC-EXAMPLE-2026" /> : <div className="as-cert-frame">
          <img src="/Certificate.png" alt="Certificate template" style={{ width: '100%', height: 'auto', display: 'block', userSelect: 'none' }} />
          <TrainerSignature profileId={trainerId} />
          <div className="as-cert-overlay" style={{ top: '33%', left: '50%', width: '68%' }}>
            <span style={{ fontSize: 'clamp(1rem, 2.5vw, 1.7rem)', fontWeight: 700, color: '#be185d', lineHeight: 1.15 }}>
              {sampleRecipient || 'Jessica Taylor'}
            </span> 
          </div>
          <div className="as-cert-overlay" style={{ top: '67.2%', left: '50%', width: '65%' }}>
            <span style={{ fontSize: 'clamp(0.6rem, 1.3vw, 0.9rem)', fontWeight: 700, color: '#111827', lineHeight: 1.2 }}>
              {sampleCourseTitle || 'Mortgage Level 2: Underwriting Processes'}
            </span>
          </div>
          <div className="as-cert-overlay" style={{ top: '82.5%', left: '26%', width: '24%' }}>
            <span style={{ fontSize: 'clamp(0.5rem, 1vw, 0.7rem)', fontWeight: 600, color: '#111827' }}>{trainerSig || 'Koruna Academy Trainer'}</span>
          </div>
          <div className="as-cert-overlay" style={{ top: '82.5%', left: '50%', width: '28%' }}>
            <span style={{ fontSize: 'clamp(0.5rem, 1vw, 0.7rem)', fontWeight: 600, color: '#111827' }}>KA-ML2-2026-849201</span>
          </div>
          <div className="as-cert-overlay" style={{ top: '82.5%', left: '74%', width: '24%' }}>
            <span style={{ fontSize: 'clamp(0.5rem, 1vw, 0.7rem)', fontWeight: 600, color: '#111827' }}>September 8, 2026</span>
          </div>
        </div>}
      </div>
    </div>
  );
};
