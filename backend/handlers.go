package main

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
)

const (
	defaultLimit = 10
	maxLimit     = 100
)

type leadStore interface {
	Create(ctx context.Context, in NewLead) (Lead, error)
	UpdateStatus(ctx context.Context, id int64, status string) (Lead, error)
	List(ctx context.Context, f ListFilter) ([]Lead, int, error)
	Ping(ctx context.Context) error
}

type API struct {
	store leadStore
}

func (a *API) routes() *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", a.health)
	mux.HandleFunc("GET /api/leads", a.listLeads)
	mux.HandleFunc("POST /api/leads", a.createLead)
	mux.HandleFunc("PATCH /api/leads/{id}/status", a.updateStatus)
	return mux
}

func (a *API) health(w http.ResponseWriter, r *http.Request) {
	if err := a.store.Ping(r.Context()); err != nil {
		writeError(w, http.StatusServiceUnavailable, "database unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (a *API) createLead(w http.ResponseWriter, r *http.Request) {
	var in NewLead
	if !readJSON(w, r, &in) {
		return
	}

	in.clean()
	if errs := in.validate(); len(errs) > 0 {
		writeFieldErrors(w, http.StatusUnprocessableEntity, errs)
		return
	}

	lead, err := a.store.Create(r.Context(), in)
	if errors.Is(err, ErrDuplicateEmail) {
		writeFieldErrors(w, http.StatusConflict, map[string]string{
			"email": "A lead with this email already exists",
		})
		return
	}
	if err != nil {
		serverError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, lead)
}

func (a *API) updateStatus(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid lead id")
		return
	}

	var body struct {
		Status string `json:"status"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	if !validStatus(body.Status) {
		writeError(w, http.StatusUnprocessableEntity, "status must be one of: "+strings.Join(statuses, ", "))
		return
	}

	lead, err := a.store.UpdateStatus(r.Context(), id, body.Status)
	if errors.Is(err, ErrNotFound) {
		writeError(w, http.StatusNotFound, "lead not found")
		return
	}
	if err != nil {
		serverError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, lead)
}

func (a *API) listLeads(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()

	status := q.Get("status")
	if status != "" && !validStatus(status) {
		writeError(w, http.StatusBadRequest, "unknown status")
		return
	}

	page := intParam(q.Get("page"), 1, 1_000_000)
	limit := intParam(q.Get("limit"), defaultLimit, maxLimit)

	leads, total, err := a.store.List(r.Context(), ListFilter{
		Search: strings.TrimSpace(q.Get("q")),
		Status: status,
		Limit:  limit,
		Offset: (page - 1) * limit,
	})
	if err != nil {
		serverError(w, r, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"leads": leads,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}

func intParam(raw string, fallback, max int) int {
	n, err := strconv.Atoi(raw)
	if err != nil || n < 1 {
		return fallback
	}
	return min(n, max)
}

func readJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return false
	}
	return true
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, map[string]string{"error": msg})
}

func writeFieldErrors(w http.ResponseWriter, code int, fields map[string]string) {
	writeJSON(w, code, map[string]any{"error": "please check the form", "fields": fields})
}

func serverError(w http.ResponseWriter, r *http.Request, err error) {
	slog.Error("request failed", "method", r.Method, "path", r.URL.Path, "err", err)
	writeError(w, http.StatusInternalServerError, "something went wrong")
}
