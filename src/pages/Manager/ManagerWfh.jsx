import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaChevronLeft } from "react-icons/fa";
import { WFHRequests } from "./comps/LeaveRequests/WFHRequests";
import "./Manager.css";

const STATUS_FILTERS = ["Pending", "Approved", "Rejected"];

export const ManagerWfh = () => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState("Pending");

  return (
    <div className="manager-dashboard-wrapper manager-leaves-screen manager-tone-wfh">
      <div className="manager-leaves-nav">
        <button
          type="button"
          className="manager-menu-back"
          onClick={() => navigate("/manager")}
          aria-label="Back to Manager Panel"
        >
          <FaChevronLeft aria-hidden="true" />
          Work From Home
        </button>
      </div>
      <div className="manager-status-filters manager-status-filters--orange" role="tablist">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={statusFilter === status}
            className={statusFilter === status ? "active" : ""}
            onClick={() => setStatusFilter(status)}
          >
            {status}
          </button>
        ))}
      </div>
      <div className="manager-tab-content" role="tabpanel">
        <WFHRequests statusFilter={statusFilter} />
      </div>
    </div>
  );
};
