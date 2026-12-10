import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaChevronLeft } from 'react-icons/fa';
import { formatDate } from '../../utils/dateFormat';
import { useRefreshOnNavigate } from '../../hooks/useRefreshOnNavigate';
import './Manager.css';

const KIND_LABEL = {
  wfh: 'Convert WFH to leave',
  leave: 'Leave change',
  correction: 'Punch correction',
};

const CHIPS = ['All', 'Approved', 'Rejected'];

function dayLabel(value) {
  if (!value) return '';
  return formatDate(String(value).slice(0, 10));
}

function dateSpan(item) {
  const start = dayLabel(item.day);
  const end = dayLabel(item.end_day);
  if (start && end && item.end_day !== item.day) return `${start} to ${end}`;
  return start || '—';
}

function authHeaders(json) {
  const token = localStorage.getItem('token');
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  };
}

async function fetchManagerAttendance(status) {
  const response = await fetch(`/api/attendance-changes/manager?status=${encodeURIComponent(status)}`, {
    headers: authHeaders(false),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Could not load attendance requests.');
  }
  return Array.isArray(data.requests) ? data.requests : [];
}

async function decideRequest(item, action, note) {
  const response = await fetch(`/api/attendance-changes/manager/${item.id}`, {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify({
      action,
      day: item.day,
      note: note || '',
      leave_type: item.leave_type || '',
      revision: item.revision,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Could not save the decision.');
  }
  return data.request;
}

function RequestCard({ item, tone, children }) {
  return (
    <article className={`manager-attendance-card manager-attendance-card--${tone}`}>
      <header>
        <h4>
          {item.employee ? `${item.employee} · ` : ''}
          {dateSpan(item)}
          {' · '}
          {KIND_LABEL[item.kind] || item.kind}
        </h4>
        <span>{item.status}</span>
      </header>
      <p className="manager-attendance-meta">
        {item.leave_type || '—'}
        {item.approver ? ` · Assigned to ${item.approver}` : ''}
      </p>
      {item.reason ? <p className="manager-attendance-reason">{item.reason}</p> : null}
      {children}
    </article>
  );
}

export const ManagerAttendance = () => {
  const navigate = useNavigate();
  const [chip, setChip] = useState('All');
  const [pending, setPending] = useState([]);
  const [approved, setApproved] = useState([]);
  const [rejected, setRejected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectNote, setRejectNote] = useState('');

  const load = async () => {
    setError('');
    try {
      const [pendingList, approvedList, rejectedList] = await Promise.all([
        fetchManagerAttendance('Pending'),
        fetchManagerAttendance('Approved'),
        fetchManagerAttendance('Rejected'),
      ]);
      setPending(pendingList);
      setApproved(approvedList);
      setRejected(rejectedList);
    } catch (err) {
      setPending([]);
      setApproved([]);
      setRejected([]);
      setError(err.message || 'Could not load attendance requests.');
    } finally {
      setLoading(false);
    }
  };

  useRefreshOnNavigate(() => {
    load();
  }, []);

  const decide = async (item, action, note) => {
    setBusyId(item.id);
    setError('');
    setNotice('');
    try {
      const saved = await decideRequest(item, action, note);
      setRejectingId(null);
      setRejectNote('');
      setNotice(saved?.status ? `Decision saved · ${saved.status}` : 'Decision saved.');
      await load();
    } catch (err) {
      setError(err.message || 'Could not save the decision.');
    } finally {
      setBusyId(null);
    }
  };

  const visible = chip === 'Approved'
    ? { key: 'approved', title: 'Approved', items: approved, pending: false }
    : chip === 'Rejected'
      ? { key: 'rejected', title: 'Rejected', items: rejected, pending: false }
      : { key: 'pending', title: 'Pending', items: pending, pending: true };

  return (
    <div className="manager-dashboard-wrapper manager-attendance-screen manager-tone-attendance">
      <div className="manager-leaves-nav">
        <button
          type="button"
          className="manager-menu-back"
          onClick={() => navigate('/manager')}
          aria-label="Back to Manager Panel"
        >
          <FaChevronLeft aria-hidden="true" />
          Attendance
        </button>
      </div>
      <div className="manager-status-filters manager-status-filters--orange manager-attendance-chips" role="tablist">
        {CHIPS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={chip === name}
            className={chip === name ? 'active' : ''}
            onClick={() => setChip(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {notice ? <p className="manager-attendance-note">{notice}</p> : null}
      {error ? <p className="manager-attendance-error" role="alert">{error}</p> : null}
      <section className="manager-attendance-group">
        <h3>{visible.title}</h3>
        {loading ? <p className="manager-attendance-note">Loading requests…</p> : null}
        {!loading && visible.items.length === 0 ? (
          <p className="manager-attendance-note">No {visible.title.toLowerCase()} requests.</p>
        ) : null}
        {visible.items.map((item) => (
          <RequestCard key={item.id} item={item} tone={visible.key}>
            {visible.pending ? (
              <>
                {rejectingId === item.id ? (
                  <label className="manager-attendance-reject-note">
                    Decision reason
                    <textarea
                      value={rejectNote}
                      maxLength={255}
                      required
                      onChange={(event) => setRejectNote(event.target.value)}
                    />
                  </label>
                ) : null}
                <div className="manager-attendance-actions">
                  <button
                    type="button"
                    className="manager-attendance-approve"
                    disabled={busyId === item.id}
                    onClick={() => decide(item, 'approve', '')}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="manager-attendance-reject"
                    disabled={busyId === item.id}
                    onClick={() => {
                      if (rejectingId !== item.id) {
                        setRejectingId(item.id);
                        setRejectNote('');
                        return;
                      }
                      if (!rejectNote.trim()) {
                        setError('Enter a decision reason to reject.');
                        return;
                      }
                      decide(item, 'reject', rejectNote.trim());
                    }}
                  >
                    Reject
                  </button>
                </div>
              </>
            ) : null}
          </RequestCard>
        ))}
      </section>
    </div>
  );
};
