import React, { useEffect, useState } from "react";
import AuthPanel from "./features/auth/AuthPanel.jsx";
import EventEditor from "./features/events/EventEditor.jsx";
import { apiRequest } from "./lib/api.js";

const registrationStatuses = ["registered", "waitlisted", "cancelled"];

function readSession() {
  try {
    const token = sessionStorage.getItem("campusconnect.token");
    const user = JSON.parse(sessionStorage.getItem("campusconnect.user") || "null");
    return token && user ? { token, user } : null;
  } catch {
    return null;
  }
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date to be confirmed";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatStatus(status) {
  return status.replaceAll("_", " ");
}

function App() {
  const [session, setSession] = useState(readSession);
  const [authLoading, setAuthLoading] = useState(() => Boolean(readSession()?.token));
  const [authMode, setAuthMode] = useState(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [activeView, setActiveView] = useState("discover");
  const [events, setEvents] = useState([]);
  const [eventPage, setEventPage] = useState(1);
  const [eventPagination, setEventPagination] = useState(null);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [registrations, setRegistrations] = useState([]);
  const [registrationsLoading, setRegistrationsLoading] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [participantsEventId, setParticipantsEventId] = useState(null);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [eventEditor, setEventEditor] = useState(null);
  const [actionBusy, setActionBusy] = useState("");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const saved = readSession();
    if (!saved) {
      setAuthLoading(false);
      return;
    }

    let active = true;
    apiRequest("/auth/me", { token: saved.token })
      .then(({ user }) => {
        if (!active) return;
        const nextSession = { token: saved.token, user };
        sessionStorage.setItem("campusconnect.user", JSON.stringify(user));
        setSession(nextSession);
      })
      .catch(() => {
        if (!active) return;
        sessionStorage.removeItem("campusconnect.token");
        sessionStorage.removeItem("campusconnect.user");
        setSession(null);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(null), 5200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  async function loadEvents(page = 1, append = false) {
    setEventsLoading(true);
    try {
      const result = await apiRequest(`/events?page=${page}&limit=50`);
      setEvents((current) => append ? [...current, ...result.events] : result.events);
      setEventPage(page);
      setEventPagination(result.pagination);
    } catch (error) {
      setNotice({ kind: "error", message: error.message });
    } finally {
      setEventsLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  async function loadMyRegistrations() {
    if (!session?.token || session.user.role !== "volunteer") return;
    setRegistrationsLoading(true);
    try {
      const result = await apiRequest("/registrations/me", { token: session.token });
      setRegistrations(result.registrations);
    } catch (error) {
      setNotice({ kind: "error", message: error.message });
    } finally {
      setRegistrationsLoading(false);
    }
  }

  async function handleAuthSubmit(values) {
    setAuthBusy(true);
    try {
      if (authMode === "register") {
        await apiRequest("/auth/register", { method: "POST", body: values });
        setAuthMode("login");
        setNotice({ kind: "success", message: "Volunteer account created. Sign in to continue." });
      } else {
        const result = await apiRequest("/auth/login", { method: "POST", body: values });
        const nextSession = { token: result.token, user: result.user };
        sessionStorage.setItem("campusconnect.token", result.token);
        sessionStorage.setItem("campusconnect.user", JSON.stringify(result.user));
        setSession(nextSession);
        setAuthMode(null);
        setActiveView("discover");
        setNotice({ kind: "success", message: `Signed in as ${result.user.name}.` });
      }
    } catch (error) {
      setNotice({ kind: "error", message: error.message });
    } finally {
      setAuthBusy(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("campusconnect.token");
    sessionStorage.removeItem("campusconnect.user");
    setSession(null);
    setActiveView("discover");
    setAuthMode(null);
    setRegistrations([]);
    setParticipants([]);
    setSelectedEvent(null);
    setNotice({ kind: "success", message: "You have been signed out." });
  }

  async function showEvent(event) {
    setSelectedEvent(event);
    setParticipants([]);
    setParticipantsEventId(null);
    setDetailLoading(true);
    try {
      const result = await apiRequest(`/events/${event._id}`);
      setSelectedEvent(result.event);
    } catch (error) {
      setNotice({ kind: "error", message: error.message });
    } finally {
      setDetailLoading(false);
    }
  }

  async function registerForEvent(event) {
    if (!session) {
      setAuthMode("login");
      setNotice({ kind: "error", message: "Sign in with a volunteer account to register." });
      return;
    }
    if (session.user.role !== "volunteer") {
      setNotice({ kind: "error", message: "Only volunteer accounts can register for events." });
      return;
    }

    setActionBusy(`register:${event._id}`);
    try {
      await apiRequest(`/events/${event._id}/register`, {
        method: "POST",
        token: session.token,
      });
      setNotice({ kind: "success", message: `You are registered for ${event.title}.` });
      await loadMyRegistrations();
    } catch (error) {
      setNotice({ kind: "error", message: error.message });
    } finally {
      setActionBusy("");
    }
  }

  async function cancelRegistration(registration) {
    setActionBusy(`cancel:${registration._id}`);
    try {
      await apiRequest(`/registrations/${registration._id}`, {
        method: "DELETE",
        token: session.token,
      });
      setNotice({ kind: "success", message: "Registration cancelled." });
      await loadMyRegistrations();
    } catch (error) {
      setNotice({ kind: "error", message: error.message });
    } finally {
      setActionBusy("");
    }
  }

  async function saveEvent(values) {
    const editing = eventEditor?.event;
    setActionBusy("event-save");
    try {
      const result = await apiRequest(editing ? `/events/${editing._id}` : "/events", {
        method: editing ? "PUT" : "POST",
        token: session.token,
        body: values,
      });
      setEventEditor(null);
      setNotice({ kind: "success", message: editing ? "Event updated." : "Event created." });
      await loadEvents(1);
      setSelectedEvent(result.event);
    } catch (error) {
      setNotice({ kind: "error", message: error.message });
    } finally {
      setActionBusy("");
    }
  }

  async function deleteEvent(event) {
    if (!window.confirm(`Delete “${event.title}”? This cannot be undone.`)) return;
    setActionBusy(`delete:${event._id}`);
    try {
      await apiRequest(`/events/${event._id}`, {
        method: "DELETE",
        token: session.token,
      });
      setNotice({ kind: "success", message: "Event deleted." });
      setSelectedEvent(null);
      await loadEvents(1);
    } catch (error) {
      setNotice({ kind: "error", message: error.message });
    } finally {
      setActionBusy("");
    }
  }

  async function loadParticipants(event) {
    setParticipantsLoading(true);
    setParticipantsEventId(event._id);
    try {
      const result = await apiRequest(`/events/${event._id}/registrations`, {
        token: session.token,
      });
      setParticipants(result.registrations);
    } catch (error) {
      setNotice({ kind: "error", message: error.message });
      setParticipants([]);
      setParticipantsEventId(null);
    } finally {
      setParticipantsLoading(false);
    }
  }

  async function changeRegistrationStatus(registration, status) {
    setActionBusy(`status:${registration.id}`);
    try {
      const result = await apiRequest(`/registrations/${registration.id}/status`, {
        method: "PATCH",
        token: session.token,
        body: { status },
      });
      setParticipants((current) => current.map((item) =>
        item.id === registration.id ? { ...item, status: result.registration.status } : item,
      ));
      setNotice({ kind: "success", message: "Registration status updated." });
    } catch (error) {
      setNotice({ kind: "error", message: error.message });
      if (participantsEventId) {
        const event = events.find((item) => item._id === participantsEventId);
        if (event) await loadParticipants(event);
      }
    } finally {
      setActionBusy("");
    }
  }

  function openView(view) {
    setAuthMode(null);
    setActiveView(view);
    setEventEditor(null);
    if (view === "registrations") loadMyRegistrations();
  }

  const isOrganizer = session?.user.role === "organizer";
  const myEvents = isOrganizer
    ? events.filter((event) => String(event.organizer) === String(session.user.id))
    : [];
  const currentEvents = activeView === "myEvents" ? myEvents : events;
  const visibleEvents = currentEvents.filter((event) => {
    const query = search.trim().toLowerCase();
    return !query || `${event.title} ${event.description} ${event.location}`.toLowerCase().includes(query);
  });

  if (authLoading) {
    return <main className="screen-loading"><span className="spinner" /> Restoring your session...</main>;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => openView("discover")} type="button">
          <span className="brand-mark">CC</span>
          <span>CampusConnect</span>
        </button>
        <nav className="main-nav" aria-label="Main navigation">
          <button
            className={activeView === "discover" && !authMode ? "nav-link active" : "nav-link"}
            onClick={() => openView("discover")}
            type="button"
          >Discover</button>
          {session?.user.role === "volunteer" && (
            <button
              className={activeView === "registrations" && !authMode ? "nav-link active" : "nav-link"}
              onClick={() => openView("registrations")}
              type="button"
            >My registrations</button>
          )}
          {isOrganizer && (
            <button
              className={activeView === "myEvents" && !authMode ? "nav-link active" : "nav-link"}
              onClick={() => openView("myEvents")}
              type="button"
            >My events</button>
          )}
        </nav>
        <div className="account-actions">
          {session ? (
            <>
              <span className="user-chip"><span className="user-dot" />{session.user.name}</span>
              <button className="button button-quiet logout-button" onClick={logout} type="button">Sign out</button>
            </>
          ) : (
            <>
              <button className="button button-quiet" onClick={() => setAuthMode("login")} type="button">Sign in</button>
              <button className="button button-primary small-primary" onClick={() => setAuthMode("register")} type="button">Join as volunteer</button>
            </>
          )}
        </div>
      </header>

      <main className="page-shell">
        {notice && (
          <div className={`notice notice-${notice.kind}`} role="status">
            <span>{notice.message}</span>
            <button aria-label="Dismiss message" onClick={() => setNotice(null)} type="button">×</button>
          </div>
        )}

        {authMode ? (
          <AuthPanel busy={authBusy} mode={authMode} onModeChange={setAuthMode} onSubmit={handleAuthSubmit} />
        ) : activeView === "registrations" ? (
          <section className="content-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR CAMPUS COMMITMENTS</p>
                <h1>My registrations</h1>
                <p className="section-subtitle">Keep track of the events you signed up for.</p>
              </div>
              <button className="button button-quiet" onClick={loadMyRegistrations} type="button">Refresh</button>
            </div>
            {registrationsLoading ? <LoadingLine label="Loading your registrations..." /> : registrations.length === 0 ? (
              <EmptyState title="No registrations yet" detail="Browse events and choose one to get involved." />
            ) : (
              <div className="registration-list">
                {registrations.map((registration) => {
                  const event = registration.event;
                  return (
                    <article className="registration-row" key={registration._id}>
                      <div className="registration-date">
                        {event ? new Date(event.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—"}
                      </div>
                      <div className="registration-main">
                        <h3>{event?.title || "Event unavailable"}</h3>
                        <p>{event ? `${formatDate(event.date)} · ${event.location}` : "This event is no longer available."}</p>
                      </div>
                      <span className={`status-pill status-${registration.status}`}>{formatStatus(registration.status)}</span>
                      {registration.status !== "cancelled" && (
                        <button
                          className="button button-quiet danger-action"
                          disabled={actionBusy === `cancel:${registration._id}`}
                          onClick={() => cancelRegistration(registration)}
                          type="button"
                        >
                          {actionBusy === `cancel:${registration._id}` ? "Cancelling..." : "Cancel"}
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <>
            <section className="welcome-row">
              <div>
                <p className="eyebrow">CAMPUS EVENTS · VOLUNTEER OPPORTUNITIES</p>
                <h1>{activeView === "myEvents" ? "Your events, in motion." : "Find your next way to show up."}</h1>
                <p className="section-subtitle">
                  {activeView === "myEvents"
                    ? "Create opportunities and keep your event details current."
                    : "Meet people, support a cause, and make campus life happen."}
                </p>
              </div>
              {isOrganizer && activeView === "myEvents" && (
                <button className="button button-primary create-button" onClick={() => setEventEditor({ event: null })} type="button">
                  Create event
                </button>
              )}
            </section>

            {eventEditor && (
              <EventEditor
                key={eventEditor.event?._id ?? "new-event"}
                busy={actionBusy === "event-save"}
                event={eventEditor.event}
                onCancel={() => setEventEditor(null)}
                onSave={saveEvent}
              />
            )}

            <section className="workspace-grid">
              <div className="events-column">
                <div className="list-toolbar">
                  <div>
                    <h2>{activeView === "myEvents" ? "Your event list" : "Open opportunities"}</h2>
                    <span className="result-count">
                      {activeView === "myEvents" ? myEvents.length : eventPagination?.total ?? events.length} events
                    </span>
                  </div>
                  <label className="search-box">
                    <span className="sr-only">Search events</span>
                    <input onChange={(event) => setSearch(event.target.value)} placeholder="Search events" type="search" value={search} />
                  </label>
                </div>

                {eventsLoading && events.length === 0 ? <LoadingLine label="Loading events..." /> : visibleEvents.length === 0 ? (
                  <EmptyState
                    title={activeView === "myEvents" ? "No events to manage" : "No matching events"}
                    detail={activeView === "myEvents" ? "Create your first campus event." : "Try another search, or check back soon."}
                  />
                ) : (
                  <div className="event-list">
                    {visibleEvents.map((event) => (
                      <article className="event-card" key={event._id}>
                        <div className="event-card-top">
                          <span className={`status-pill status-${event.status}`}>{formatStatus(event.status)}</span>
                          <span className="capacity-note">{event.capacity} places</span>
                        </div>
                        <h3>{event.title}</h3>
                        <p className="event-summary">{event.description}</p>
                        <div className="event-meta"><span>{formatDate(event.date)}</span><span>{event.location}</span></div>
                        <div className="event-card-actions">
                          <button className="button button-secondary" onClick={() => showEvent(event)} type="button">View details</button>
                          {activeView === "myEvents" && (
                            <>
                              <button className="button button-quiet" onClick={() => setEventEditor({ event })} type="button">Edit</button>
                              <button className="button button-quiet" onClick={() => loadParticipants(event)} type="button">Participants</button>
                              <button
                                className="button button-quiet danger-action"
                                disabled={actionBusy === `delete:${event._id}`}
                                onClick={() => deleteEvent(event)}
                                type="button"
                              >{actionBusy === `delete:${event._id}` ? "Deleting..." : "Delete"}</button>
                            </>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {eventPagination && eventPage < eventPagination.totalPages && (
                  <button className="button button-quiet load-more" disabled={eventsLoading} onClick={() => loadEvents(eventPage + 1, true)} type="button">
                    {eventsLoading ? "Loading..." : "Load more events"}
                  </button>
                )}
              </div>

              <aside className="detail-panel">
                {selectedEvent ? (
                  <>
                    {detailLoading ? <LoadingLine label="Loading event details..." /> : (
                      <>
                        <p className="eyebrow">EVENT DETAILS</p>
                        <span className={`status-pill status-${selectedEvent.status}`}>{formatStatus(selectedEvent.status)}</span>
                        <h2>{selectedEvent.title}</h2>
                        <p className="detail-description">{selectedEvent.description}</p>
                        <dl className="detail-list">
                          <div><dt>When</dt><dd>{formatDate(selectedEvent.date)}</dd></div>
                          <div><dt>Where</dt><dd>{selectedEvent.location}</dd></div>
                          <div><dt>Capacity</dt><dd>{selectedEvent.capacity} volunteers</dd></div>
                        </dl>
                        {activeView === "myEvents" ? (
                          <button className="button button-primary full-button" onClick={() => loadParticipants(selectedEvent)} type="button">View participants</button>
                        ) : (
                          <button
                            className="button button-primary full-button"
                            disabled={actionBusy === `register:${selectedEvent._id}` || selectedEvent.status !== "upcoming"}
                            onClick={() => registerForEvent(selectedEvent)}
                            type="button"
                          >{actionBusy === `register:${selectedEvent._id}` ? "Registering..." : "Register for this event"}</button>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <div className="detail-empty">
                    <span className="detail-marker">01</span>
                    <h2>Choose an event</h2>
                    <p>Select an event from the list to see its details and available actions.</p>
                  </div>
                )}

                {participantsEventId && (
                  <div className="participants-section">
                    <div className="participants-heading">
                      <h3>Participants</h3>
                      <button className="text-button" onClick={() => { setParticipantsEventId(null); setParticipants([]); }} type="button">Close</button>
                    </div>
                    {participantsLoading ? <LoadingLine label="Loading participants..." /> : participants.length === 0 ? (
                      <p className="muted-copy">No registrations yet.</p>
                    ) : participants.map((participant) => (
                      <div className="participant-row" key={participant.id}>
                        <div><strong>{participant.volunteer?.name || "Volunteer unavailable"}</strong><span>{participant.volunteer?.email || ""}</span></div>
                        <select
                          aria-label={`Registration status for ${participant.volunteer?.name || "participant"}`}
                          disabled={actionBusy === `status:${participant.id}`}
                          onChange={(event) => changeRegistrationStatus(participant, event.target.value)}
                          value={participant.status}
                        >
                          {registrationStatuses.map((status) => <option key={status} value={status}>{formatStatus(status)}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </aside>
            </section>
          </>
        )}
      </main>
      <footer className="site-footer"><span>CampusConnect</span><span>Make campus happen together.</span></footer>
    </div>
  );
}

function LoadingLine({ label }) {
  return <div className="loading-line"><span className="spinner" />{label}</div>;
}

function EmptyState({ title, detail }) {
  return <div className="empty-state"><span className="empty-rule" /><h3>{title}</h3><p>{detail}</p></div>;
}

export default App;