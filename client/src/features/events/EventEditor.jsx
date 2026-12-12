import React from "react";

function toLocalDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

export default function EventEditor({ event, busy, onCancel, onSave }) {
  function handleSubmit(formEvent) {
    formEvent.preventDefault();
    const data = new FormData(formEvent.currentTarget);
    onSave({
      title: data.get("title"),
      description: data.get("description"),
      date: new Date(data.get("date")).toISOString(),
      location: data.get("location"),
      capacity: Number(data.get("capacity")),
      status: data.get("status"),
    });
  }

  return (
    <section className="editor-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">EVENT DETAILS</p>
          <h2>{event ? "Edit event" : "Create an event"}</h2>
        </div>
        <button className="button button-quiet" onClick={onCancel} type="button">
          Close
        </button>
      </div>
      <form className="event-form" onSubmit={handleSubmit}>
        <label>
          Event title
          <input
            defaultValue={event?.title || ""}
            maxLength="160"
            name="title"
            required
          />
        </label>
        <label>
          Description
          <textarea
            defaultValue={event?.description || ""}
            maxLength="5000"
            name="description"
            required
            rows="4"
          />
        </label>
        <div className="form-row">
          <label>
            Date and time
            <input
              defaultValue={toLocalDateTime(event?.date)}
              name="date"
              required
              type="datetime-local"
            />
          </label>
          <label>
            Volunteer capacity
            <input
              defaultValue={event?.capacity || 1}
              min="1"
              name="capacity"
              required
              type="number"
            />
          </label>
        </div>
        <div className="form-row">
          <label>
            Location
            <input
              defaultValue={event?.location || ""}
              maxLength="250"
              name="location"
              required
            />
          </label>
          <label>
            Status
            <select defaultValue={event?.status || "upcoming"} name="status">
              <option value="upcoming">Upcoming</option>
              <option value="ongoing">Ongoing</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
        </div>
        <div className="form-actions">
          <button className="button button-primary" disabled={busy} type="submit">
            {busy ? "Saving..." : event ? "Save changes" : "Create event"}
          </button>
          <button className="button button-quiet" onClick={onCancel} type="button">
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}