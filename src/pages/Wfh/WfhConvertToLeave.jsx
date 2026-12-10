import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { FaChevronLeft } from 'react-icons/fa';
import { toast } from 'react-toastify';
import '../Leaves/LeaveRequestScreens.css';

const LEAVE_TYPES = ['Casual Leave', 'Privilege Leave', 'Half Day Leave'];

function dayOnly(value) {
  return String(value || '').slice(0, 10);
}

export function WfhConvertToLeave() {
  const { requestId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const passedFrom = dayOnly(location.state?.from);
  const passedTo = dayOnly(location.state?.to);
  const [bounds, setBounds] = useState({ from: passedFrom, to: passedTo || passedFrom });
  const [start, setStart] = useState(passedFrom);
  const [end, setEnd] = useState(passedTo || passedFrom);
  const [leaveType, setLeaveType] = useState('Casual Leave');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(!passedFrom);
  const types = useMemo(
    () => (start && start === end ? LEAVE_TYPES : LEAVE_TYPES.filter((type) => type !== 'Half Day Leave')),
    [start, end],
  );

  useEffect(() => {
    if (types.includes(leaveType)) return;
    setLeaveType(types[0]);
  }, [leaveType, types]);

  useEffect(() => {
    if (passedFrom) return undefined;
    let cancelled = false;
    const token = localStorage.getItem('token');
    (async () => {
      try {
        const response = await fetch(`/api/leave/request-details/wfh/${encodeURIComponent(requestId)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        const from = dayOnly(data.request?.start_date);
        const to = dayOnly(data.request?.end_date) || from;
        if (!response.ok || !from) {
          setError(data.message || 'Could not load this request.');
          setLoading(false);
          return;
        }
        setBounds({ from, to });
        setStart(from);
        setEnd(to);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError('Could not load this request.');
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
          kind: 'wfh',
          source_id: Number(requestId),
          day: start,
          end_day: end,
          leave_type: types.includes(leaveType) ? leaveType : types[0],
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
      navigate('/wfh');
    } catch {
      setError('Attendance request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="lrd-page">
      <button type="button" className="lrd-back" onClick={() => navigate('/wfh')}>
        <FaChevronLeft aria-hidden="true" />
        <span>Work From Home</span>
      </button>
      <form className="lrd-card lrd-card--convert" onSubmit={submit}>
        <h2 className="lrd-convert-title">Convert work from home to leave</h2>
        {loading ? <p className="lrd-muted">Loading this request…</p> : null}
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
        <label className="lrd-field">
          Leave type
          <select value={types.includes(leaveType) ? leaveType : types[0]} onChange={(event) => setLeaveType(event.target.value)}>
            {types.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </label>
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
        <button className="lrd-submit lrd-submit--convert" type="submit" disabled={sending || loading}>
          {sending ? 'Sending…' : 'Submit request'}
        </button>
      </form>
    </main>
  );
}
