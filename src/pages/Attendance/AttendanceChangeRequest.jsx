import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaChevronLeft } from 'react-icons/fa';
import { FiClock, FiEdit3 } from 'react-icons/fi';
import './AttendanceChangeRequest.css';

const API = '/api/attendance-changes';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const KINDS = {
  correction: 'Punch correction',
  leave: 'Leave change',
  wfh: 'Convert work from home to leave',
};

async function attendanceApi(path, method = 'GET', body) {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error('The attendance request could not be read. Try again.');
  }
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Attendance request failed.');
  }
  return data;
}

function showStamp(value) {
  if (!value) return 'Missing';
  return String(value).replace('T', ' ').slice(0, 19);
}

function clockPart(value) {
  return String(value || '').split('T')[1]?.slice(0, 8) || '';
}

function istMs(stamp) {
  return Date.parse(`${stamp}+05:30`);
}

function joinStamp(day, time) {
  if (!day || !time) return '';
  return `${day}T${time.length === 5 ? `${time}:00` : time}`;
}

function formatWork(seconds) {
  const safe = Math.max(0, seconds || 0);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

function sessionSeconds(session) {
  if (!session.punch_in || !session.punch_out) return 0;
  return Math.max(0, Math.floor((istMs(session.punch_out) - istMs(session.punch_in)) / 1000));
}

function sessionError(sessions) {
  for (const [index, session] of sessions.entries()) {
    if (session.punch_in && session.punch_out && istMs(session.punch_out) <= istMs(session.punch_in)) {
      return `Session ${index + 1} punch-out must be after punch-in.`;
    }
    if (index && session.punch_in && sessions[index - 1].punch_out && istMs(session.punch_in) <= istMs(sessions[index - 1].punch_out)) {
      return `Session ${index + 1} must start after session ${index} ends.`;
    }
    if ([session.punch_in, session.punch_out].some((stamp) => stamp && istMs(stamp) > Date.now())) {
      return `Session ${index + 1} cannot include a future punch time.`;
    }
  }
  return '';
}

function sessionsFromPunch(punch) {
  const recorded = punch?.sessions || [];
  const rows = recorded.length ? recorded : [{ id: null, ...punch }];
  return rows.map((row, index, all) => ({
    id: row.id ?? null,
    punch_in: (index === 0 && punch?.punch_in) || row.punch_in || '',
    punch_out: (index === all.length - 1 && punch?.punch_out) || row.punch_out || '',
  }));
}

export function AttendanceChangeRequest() {
  const navigate = useNavigate();
  const now = new Date();
  const [historyView, setHistoryView] = useState(false);
  const [notice, setNotice] = useState('');
  const [day, setDay] = useState('');
  const [preview, setPreview] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const years = useMemo(() => {
    const current = new Date().getFullYear();
    const list = [current - 1, current, current + 1];
    if (!list.includes(year)) list.push(year);
    return list;
  }, [year]);

  useEffect(() => {
    if (!day) {
      setPreview(null);
      setSessions([]);
      return undefined;
    }
    let cancelled = false;
    setPreview(null);
    attendanceApi(`/mine/punch-preview?${new URLSearchParams({ day })}`)
      .then((data) => {
        if (cancelled) return;
        if (!Array.isArray(data.punch?.sessions)) {
          setPreview({ day, error: 'Recorded punches could not be loaded for this date.' });
          setSessions([]);
          return;
        }
        setPreview({ day, punch: data.punch });
        setSessions(sessionsFromPunch(data.punch));
      })
      .catch((err) => {
        if (!cancelled) {
          setPreview({ day, error: err.message || 'Recorded punches could not be loaded.' });
          setSessions([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [day]);

  const timeError = sessionError(sessions);
  const totalSeconds = sessions.reduce((sum, session) => sum + sessionSeconds(session), 0);

  const updateSession = (index, patch) => {
    setSessions((rows) => rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  };

  const sendRequest = async (event) => {
    event.preventDefault();
    if (sending || !sessions.length || timeError) return;
    setSending(true);
    setFormError('');
    try {
      const data = await attendanceApi('/mine/punch-correction', 'POST', {
        day,
        reason,
        sessions: sessions.map(({ id, punch_in, punch_out }) => ({ id, punch_in, punch_out })),
      });
      const request = data.request || {};
      setNotice(request.approver
        ? `Request sent to ${request.approver}. Status is ${request.status}.`
        : 'Request saved. HR has been asked to resolve the manager assignment.');
      setDay('');
      setReason('');
      setSessions([]);
      setPreview(null);
    } catch (err) {
      setFormError(err.message || 'Attendance request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="acr-page">
      <button
        type="button"
        className="acr-back"
        onClick={() => navigate('/attendance')}
      >
        <FaChevronLeft aria-hidden="true" />
        <span>Attendance</span>
      </button>
      <header className="acr-banner">
        <div className="acr-banner-title">
          <FiCalendarIcon />
          <div>
            <h1>Attendance Change Request</h1>
            <p>Correct a missed or incorrect punch and track its review.</p>
          </div>
        </div>
      </header>

      <div className="acr-tabs" role="tablist" aria-label="Attendance request views">
        <button type="button" aria-pressed={!historyView} onClick={() => setHistoryView(false)}>
          <FiEdit3 size={16} aria-hidden="true" /> New request
        </button>
        <button type="button" aria-pressed={historyView} onClick={() => setHistoryView(true)}>
          <FiClock size={16} aria-hidden="true" /> Request history
        </button>
      </div>

      {notice ? <p className="acr-notice" role="status">{notice}</p> : null}

      {historyView ? (
        <RequestHistory month={month} year={year} years={years} setMonth={setMonth} setYear={setYear} />
      ) : (
        <form className="acr-card" onSubmit={sendRequest}>
          <h2>Request a punch correction</h2>
          <label className="acr-field">
            Affected date
            <div className={`acr-date-field${day ? ' has-value' : ''}`}>
              <input
                type="date"
                required
                value={day}
                onChange={(event) => {
                  setDay(event.target.value);
                  setSessions([]);
                  setFormError('');
                }}
              />
              {!day ? <span className="acr-date-placeholder">Choose date</span> : null}
            </div>
          </label>

          <div className="acr-recorded" role="status">
            <div className="acr-recorded-head">
              <strong>Recorded punches</strong>
              <span>IST</span>
            </div>
            {!day ? <p>Select a date to see the times already on record.</p> : null}
            {day && preview?.day !== day ? <p>Checking recorded punches…</p> : null}
            {preview?.day === day && preview.error ? <p role="alert">{preview.error}</p> : null}
            {preview?.day === day && !preview.error ? (
              <dl>
                <div>
                  <dt>Punch in</dt>
                  <dd>{showStamp(preview.punch?.punch_in)}</dd>
                </div>
                <div>
                  <dt>Punch out</dt>
                  <dd>{showStamp(preview.punch?.punch_out)}</dd>
                </div>
              </dl>
            ) : null}
          </div>

          {sessions.length > 0 ? (
            <div className="acr-sessions">
              {sessions.map((session, index) => (
                <fieldset key={session.id ?? `session-${index}`}>
                  <legend>Session {index + 1}</legend>
                  <label>
                    Punch in (IST)
                    <input
                      type="time"
                      step="1"
                      required
                      value={clockPart(session.punch_in)}
                      onChange={(event) => updateSession(index, { punch_in: joinStamp(day, event.target.value) })}
                    />
                  </label>
                  <label>
                    Punch out (IST)
                    <input
                      type="time"
                      step="1"
                      required
                      value={clockPart(session.punch_out)}
                      onChange={(event) => updateSession(index, { punch_out: joinStamp(day, event.target.value) })}
                    />
                  </label>
                  <small>Working time {formatWork(sessionSeconds(session))}</small>
                </fieldset>
              ))}
              <strong>Total working time {formatWork(totalSeconds)}</strong>
              {timeError ? <p className="acr-error" role="alert">{timeError}</p> : null}
            </div>
          ) : null}

          <label className="acr-field">
            Reason
            <textarea
              placeholder="Explain what happened"
              required
              minLength={20}
              maxLength={255}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <span className="acr-count">At least 20 characters <span>{reason.length}/255</span></span>
          </label>
          {formError ? <p className="acr-error" role="alert">{formError}</p> : null}
          <button className="acr-send" type="submit" disabled={sending || !sessions.length || Boolean(timeError)}>
            {sending ? 'Sending…' : 'Send request'}
          </button>
        </form>
      )}
    </main>
  );
}

function FiCalendarIcon() {
  return (
    <span className="acr-banner-icon" aria-hidden="true">
      <FiClock size={22} />
    </span>
  );
}

function RequestHistory({ month, year, years, setMonth, setYear }) {
  const [requests, setRequests] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const label = `${MONTHS[month - 1]} ${year}`;

  const load = useCallback(async (before = null) => {
    const params = new URLSearchParams({
      month: String(month),
      year: String(year),
      limit: before === null ? '5' : '10',
    });
    if (before !== null) params.set('before', String(before));
    const data = await attendanceApi(`/mine/history?${params}`);
    return { items: data.requests || [], next: data.next_cursor ?? null };
  }, [month, year]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    load(null)
      .then((page) => {
        if (cancelled) return;
        setRequests(page.items);
        setCursor(page.next);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load requests.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const loadMore = async () => {
    if (cursor === null || loadingMore) return;
    setLoadingMore(true);
    setError('');
    try {
      const page = await load(cursor);
      setRequests((rows) => [...rows, ...page.items]);
      setCursor(page.next);
    } catch (err) {
      setError(err.message || 'Could not load more requests.');
    } finally {
      setLoadingMore(false);
    }
  };

  const withdraw = async (item) => {
    setBusyId(item.id);
    setError('');
    try {
      await attendanceApi(`/mine/${item.id}/withdraw`, 'POST');
      const page = await load(null);
      setRequests(page.items);
      setCursor(page.next);
    } catch (err) {
      setError(err.message || 'Could not withdraw the request.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="acr-card">
      <h2>Request history</h2>
      <div className="acr-period">
        <label>
          Month
          <select value={month} onChange={(event) => setMonth(Number(event.target.value))}>
            {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
          </select>
        </label>
        <label>
          Year
          <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
            {years.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
      </div>
      {loading ? <p>Loading requests…</p> : null}
      {!loading && !error && requests.length === 0 ? (
        <div className="acr-empty">
          <FiClock size={22} aria-hidden="true" />
          <p>No requests for {label}.</p>
        </div>
      ) : null}
      {requests.map((item) => (
        <article key={item.id} className="acr-history-item">
          <div>
            <strong>{KINDS[item.kind] || item.kind}</strong>
            <span>{item.day}</span>
          </div>
          <span className="acr-status" data-status={item.status}>{item.status}</span>
          <p>{item.reason}</p>
          {item.status === 'Pending' && item.can_withdraw ? (
            <button type="button" disabled={busyId === item.id} onClick={() => withdraw(item)}>
              {busyId === item.id ? 'Withdrawing…' : 'Withdraw'}
            </button>
          ) : null}
        </article>
      ))}
      {error ? <p className="acr-error" role="alert">{error}</p> : null}
      {cursor !== null ? (
        <button className="acr-more" type="button" disabled={loadingMore} onClick={loadMore}>
          {loadingMore ? 'Loading…' : 'Load 10 more'}
        </button>
      ) : null}
    </section>
  );
}
