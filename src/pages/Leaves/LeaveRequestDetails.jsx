import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FaChevronLeft } from 'react-icons/fa';
import { formatDate, formatDateTime } from '../../utils/dateFormat';
import './LeaveRequestScreens.css';

function dateRange(start, end) {
  if (!start) return '—';
  if (!end || String(start).slice(0, 10) === String(end).slice(0, 10)) return formatDate(start);
  return `${formatDate(start)} – ${formatDate(end)}`;
}

function DecisionList({ entries, empty }) {
  if (!entries?.length) return <p className="lrd-muted">{empty}</p>;
  return (
    <ol className="lrd-timeline">
      {entries.map((entry, index) => (
        <li key={`${entry.at || 'step'}-${index}`}>
          <strong>
            {entry.status || entry.action}
            {entry.step ? ` · ${entry.step}` : ''}
          </strong>
          <span>
            {entry.name || 'Reviewer not recorded'}
            {entry.actor_role ? ` (${entry.actor_role})` : ''}
            {' · '}
            {formatDateTime(entry.at, 'Date not recorded')}
          </span>
          {entry.day ? <span>Affected date {dateRange(entry.day, entry.end_day || entry.day)}</span> : null}
          {entry.previous?.start_date && entry.start_date ? (
            <span>
              Dates: {dateRange(entry.previous.start_date, entry.previous.end_date)}
              {' → '}
              {dateRange(entry.start_date, entry.end_date)}
            </span>
          ) : null}
          {entry.leave_type ? <span>Outcome: {entry.leave_type}</span> : null}
          {entry.note ? <p>{entry.note}</p> : null}
        </li>
      ))}
    </ol>
  );
}

export function LeaveRequestDetails() {
  return <RequestDetails kind="leave" />;
}

export function WfhRequestDetails() {
  return <RequestDetails kind="wfh" />;
}

function RequestDetails({ kind }) {
  const { requestId } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, error: '', request: null });
  const isWfh = kind === 'wfh';

  useEffect(() => {
    let cancelled = false;
    const token = localStorage.getItem('token');
    (async () => {
      try {
        const response = await fetch(`/api/leave/request-details/${kind}/${encodeURIComponent(requestId)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok || !data.request) {
          setState({
            loading: false,
            error: response.status === 404 ? 'Request not found.' : (data.message || 'Could not load request details.'),
            request: null,
          });
          return;
        }
        setState({ loading: false, error: '', request: data.request });
      } catch {
        if (!cancelled) setState({ loading: false, error: 'Could not load request details.', request: null });
      }
    })();
    return () => { cancelled = true; };
  }, [kind, requestId]);

  const request = state.request;
  const approved = [...(request?.decisions || [])].reverse().find(
    (entry) => entry.status === 'Approved' && entry.action === 'approve',
  );
  const approvedAt = approved?.at || request?.approved_at;

  return (
    <main className="lrd-page">
      <button type="button" className="lrd-back" onClick={() => navigate(isWfh ? '/wfh' : '/leaves')}>
        <FaChevronLeft aria-hidden="true" />
        <span>{isWfh ? 'Work From Home' : 'Leave requests'}</span>
      </button>

      <header className="lrd-header">
        <div>
          <h1>{isWfh ? 'Work from home request details' : 'Leave request details'}</h1>
          {request ? <p>{request.type} · #{request.id}</p> : null}
        </div>
        {request ? <span className="lrd-status" data-status={request.status}>{request.status}</span> : null}
      </header>

      {state.loading ? <p className="lrd-muted">Loading request details…</p> : null}
      {state.error ? <p className="lrd-error" role="alert">{state.error}</p> : null}

      {request ? (
        <>
          <section className="lrd-card lrd-card--summary">
            <h2>Request summary</h2>
            <dl>
              <div>
                <dt>Requested dates</dt>
                <dd>{dateRange(request.start_date, request.end_date)}</dd>
              </div>
              <div>
                <dt>Submitted</dt>
                <dd>{formatDateTime(request.created_at)}</dd>
              </div>
              {isWfh ? null : (
                <div>
                  <dt>Paid / unpaid days</dt>
                  <dd>{request.paid_days ?? '—'} / {request.unpaid_days ?? '—'}</dd>
                </div>
              )}
              {approvedAt || request.status === 'Approved' ? (
                <>
                  <div>
                    <dt>Last approved on</dt>
                    <dd>{formatDateTime(approvedAt, 'Date not recorded')}</dd>
                  </div>
                  <div>
                    <dt>Approved by</dt>
                    <dd>{approved?.name || 'Reviewer not recorded'}</dd>
                  </div>
                </>
              ) : null}
            </dl>
            <h3>Reason</h3>
            <p className="lrd-text">{request.reason || 'No reason provided.'}</p>
          </section>

          <section className="lrd-card lrd-card--history">
            <h2>Approval history</h2>
            <DecisionList
              entries={request.decisions}
              empty={request.status === 'Pending' ? 'Awaiting a decision.' : 'No approval history was recorded.'}
            />
          </section>
        </>
      ) : null}
    </main>
  );
}
