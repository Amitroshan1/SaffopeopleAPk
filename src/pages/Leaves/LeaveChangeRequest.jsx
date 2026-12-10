import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { FaChevronLeft } from 'react-icons/fa';
import { toast } from 'react-toastify';
import './LeaveRequestScreens.css';

function dayOnly(value) {
  return String(value || '').slice(0, 10);
}

export function LeaveChangeRequest() {
  const { requestId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const passedFrom = dayOnly(location.state?.from);
  const passedTo = dayOnly(location.state?.to);
  const [bounds, setBounds] = useState({ from: passedFrom, to: passedTo || passedFrom });
  const [start, setStart] = useState(passedFrom);
  const [end, setEnd] = useState(passedTo || passedFrom);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(!passedFrom);

  useEffect(() => {
    if (passedFrom) return undefined;
    let cancelled = false;
    const token = localStorage.getItem('token');
    (async () => {
      try {
        const response = await fetch(`/api/leave/request-details/leave/${encodeURIComponent(requestId)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        const from = dayOnly(data.request?.start_date);
        const to = dayOnly(data.request?.end_date) || from;
        if (!response.ok || !from) {
          setError(data.message || 'Could not load this leave.');
          setLoading(false);
          return;
        }
        setBounds({ from, to });
        setStart(from);
        setEnd(to);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError('Could not load this leave.');
          setLoading(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [passedFrom, requestId]);

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/attendance-changes/mine', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          kind: 'leave',
          source_id: Number(requestId),
          day: start,
          end_day: end,
          leave_type: 'Cancel leave',
          reason,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        setError(data.message || 'Attendance request failed.');
        return;
      }
      toast.success(data.request?.approver
        ? `Sent to ${data.request.approver}.`
        : 'Saved. HR has been asked to resolve the manager assignment.');
      navigate('/leaves');
    } catch {
      setError('Attendance request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="lrd-page">
      <button type="button" className="lrd-back" onClick={() => navigate('/leaves')}>
        <FaChevronLeft aria-hidden="true" />
        <span>Leave requests</span>
      </button>
      <form className="lrd-card lrd-card--cancel" onSubmit={submit}>
        <h2 className="lrd-cancel-title">Cancel leave</h2>
        {loading ? <p className="lrd-muted">Loading this leave…</p> : null}
        <label className="lrd-field">
          Starting date
          <input
            type="date"
            required
            min={bounds.from || undefined}
            max={end || bounds.to || undefined}
            value={start}
            onChange={(event) => setStart(event.target.value)}
          />
        </label>
        <label className="lrd-field">
          Up to date
          <input
            type="date"
            required
            min={start || bounds.from || undefined}
            max={bounds.to || undefined}
            value={end}
            onChange={(event) => setEnd(event.target.value)}
          />
        </label>
        <p className="lrd-outcome">
          <span className="lrd-outcome-label">Requested outcome</span>
          <span className="lrd-outcome-value">Cancel leave</span>
        </p>
        <label className="lrd-field">
          Reason
          <textarea
            required
            minLength={20}
            maxLength={255}
            value={reason}
            placeholder="Explain the change in at least 20 characters."
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        {error ? <p className="lrd-error" role="alert">{error}</p> : null}
        <button className="lrd-submit" type="submit" disabled={sending || loading}>
          {sending ? 'Sending…' : 'Submit request'}
        </button>
      </form>
    </main>
  );
}
