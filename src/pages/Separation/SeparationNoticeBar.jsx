import { formatDate } from '../../utils/dateFormat';
import './SeparationNoticeBar.css';

export function SeparationNoticeBar({ notice, status, onRevoke, revoking }) {
    const total = Number(notice?.notice_period_days) || 0;
    const daysLeft = Math.max(0, Number(notice?.days_left) || 0);
    const elapsed = total > 0 ? Math.min(total, Math.max(0, total - daysLeft)) : 0;
    const progress = total > 0 ? Math.min(100, Math.round((elapsed / total) * 100)) : 0;
    const endLabel = formatDate(notice?.notice_end_date);
    const startLabel = formatDate(notice?.notice_start_date);
    const statusLabel = status ? String(status).replace(/_/g, ' ') : 'In progress';

    return (
        <section className="sep-notice-bar">
            <div className="sep-notice-bar__days">
                <span className="sep-notice-bar__kicker">Notice period</span>
                <strong>{daysLeft}</strong>
                <span>days left</span>
            </div>
            <div className="sep-notice-bar__main">
                <div className="sep-notice-bar__head">
                    <div className="sep-notice-bar__title">
                        <span>Separation in progress</span>
                        <em>{statusLabel}</em>
                    </div>
                    {notice?.can_revoke && (
                        <button type="button" className="sep-notice-bar__revoke" onClick={onRevoke} disabled={revoking}>
                            {revoking ? 'Revoking...' : 'Revoke'}
                        </button>
                    )}
                </div>
                <p>Your notice period is running. Last working day is {endLabel}.</p>
                <div className="sep-notice-bar__track" aria-hidden="true">
                    <span style={{ width: `${progress}%` }} />
                </div>
                <div className="sep-notice-bar__meta">
                    <span>Started {startLabel}</span>
                    <span>{total} day notice</span>
                    <span>Ends {endLabel}</span>
                </div>
            </div>
        </section>
    );
}
