import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaChevronLeft } from "react-icons/fa";
import { ManagerProbationReviews } from "./ManagerProbationReviews";
import "./Manager.css";

const STATUS_FILTERS = [
  { value: "pending", label: "Pending" },
  { value: "submitted", label: "Submitted" },
];

export const ManagerProbation = () => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState("pending");

  return (
    <div className="manager-dashboard-wrapper manager-leaves-screen manager-tone-probation">
      <div className="manager-leaves-nav">
        <button
          type="button"
          className="manager-menu-back"
          onClick={() => navigate("/manager")}
          aria-label="Back to Manager Panel"
        >
          <FaChevronLeft aria-hidden="true" />
          Probation
        </button>
      </div>
      <div className="manager-status-filters manager-status-filters--orange" role="tablist">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status.value}
            type="button"
            role="tab"
            aria-selected={statusFilter === status.value}
            className={statusFilter === status.value ? "active" : ""}
            onClick={() => setStatusFilter(status.value)}
          >
            {status.label}
          </button>
        ))}
      </div>
      <div className="manager-tab-content" role="tabpanel">
        <ManagerProbationReviews
          embedded
          statusFilter={statusFilter}
        />
      </div>
    </div>
  );
};
