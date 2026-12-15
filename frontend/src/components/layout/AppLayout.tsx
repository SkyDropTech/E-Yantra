import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { fetchAlerts } from '../../services/api';

export const AppLayout: React.FC = () => {
  const [alertsCount, setAlertsCount] = useState(0);

  useEffect(() => {
    fetchAlerts('pending')
      .then((alerts) => setAlertsCount(alerts.length))
      .catch(() => setAlertsCount(0));
  }, []);

  return (
    <div className="flex min-h-screen bg-[#f6f8f6]">
      {/* Persistent Sidebar */}
      <Sidebar alertsCount={alertsCount} />

      {/* Main View Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header />
        <div className="h-16 shrink-0" aria-hidden="true" />
        <main className="flex-1 p-6 md:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
