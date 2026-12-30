package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type fakeStore struct {
	leads  []Lead
	filter ListFilter
	err    error
}

func (f *fakeStore) Create(_ context.Context, in NewLead) (Lead, error) {
	if f.err != nil {
		return Lead{}, f.err
	}
	for _, l := range f.leads {
		if l.Email == in.Email {
			return Lead{}, ErrDuplicateEmail
		}
	}
	l := Lead{ID: int64(len(f.leads) + 1), Name: in.Name, Email: in.Email, Phone: in.Phone, Status: in.Status}
	f.leads = append(f.leads, l)
	return l, nil
}

func (f *fakeStore) UpdateStatus(_ context.Context, id int64, status string) (Lead, error) {
	for i := range f.leads {
		if f.leads[i].ID == id {
			f.leads[i].Status = status
			return f.leads[i], nil
		}
	}
	return Lead{}, ErrNotFound
}

func (f *fakeStore) List(_ context.Context, filter ListFilter) ([]Lead, int, error) {
	f.filter = filter
	return f.leads, len(f.leads), f.err
}

func (f *fakeStore) Ping(context.Context) error { return f.err }

func send(store *fakeStore, method, path, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	rec := httptest.NewRecorder()
	(&API{store: store}).routes().ServeHTTP(rec, req)
	return rec
}

func TestCreateLead(t *testing.T) {
	store := &fakeStore{}
	rec := send(store, "POST", "/api/leads",
		`{"name":" Asha Rao ","email":"Asha@Example.com","phone":"+91 98765-43210"}`)

	if rec.Code != http.StatusCreated {
		t.Fatalf("got %d: %s", rec.Code, rec.Body)
	}
	var got Lead
	json.Unmarshal(rec.Body.Bytes(), &got)
	if got.Name != "Asha Rao" || got.Email != "asha@example.com" || got.Phone != "+919876543210" {
		t.Errorf("input was not cleaned up: %+v", got)
	}
	if got.Status != "new" {
		t.Errorf("status should default to new, got %q", got.Status)
	}
}

func TestCreateLeadValidation(t *testing.T) {
	tests := []struct {
		name, body, field string
	}{
		{"blank name", `{"name":"  ","email":"a@b.com","phone":"9876543210"}`, "name"},
		{"bad email", `{"name":"A","email":"nope","phone":"9876543210"}`, "email"},
		{"email with display name", `{"name":"A","email":"A <a@b.com>","phone":"9876543210"}`, "email"},
		{"short phone", `{"name":"A","email":"a@b.com","phone":"123"}`, "phone"},
		{"letters in phone", `{"name":"A","email":"a@b.com","phone":"98765abcde"}`, "phone"},
		{"unknown status", `{"name":"A","email":"a@b.com","phone":"9876543210","status":"maybe"}`, "status"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := send(&fakeStore{}, "POST", "/api/leads", tt.body)
			if rec.Code != http.StatusUnprocessableEntity {
				t.Fatalf("got %d: %s", rec.Code, rec.Body)
			}
			var res struct{ Fields map[string]string }
			json.Unmarshal(rec.Body.Bytes(), &res)
			if len(res.Fields) != 1 || res.Fields[tt.field] == "" {
				t.Errorf("expected only a %s error, got %v", tt.field, res.Fields)
			}
		})
	}
}

func TestCreateLeadDuplicateEmail(t *testing.T) {
	store := &fakeStore{leads: []Lead{{ID: 1, Email: "a@b.com"}}}
	rec := send(store, "POST", "/api/leads", `{"name":"A","email":"A@B.com","phone":"9876543210"}`)
	if rec.Code != http.StatusConflict {
		t.Fatalf("got %d", rec.Code)
	}
}

func TestUpdateStatus(t *testing.T) {
	tests := []struct {
		name, id, body string
		want           int
	}{
		{"ok", "1", `{"status":"won"}`, 200},
		{"unknown lead", "99", `{"status":"won"}`, 404},
		{"unknown status", "1", `{"status":"maybe"}`, 422},
		{"bad id", "abc", `{"status":"won"}`, 400},
		{"bad json", "1", `{`, 400},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{leads: []Lead{{ID: 1, Status: "new"}}}
			rec := send(store, "PATCH", "/api/leads/"+tt.id+"/status", tt.body)
			if rec.Code != tt.want {
				t.Errorf("got %d, want %d", rec.Code, tt.want)
			}
		})
	}
}

func TestListLeadsFilter(t *testing.T) {
	store := &fakeStore{}
	rec := send(store, "GET", "/api/leads?q=+asha+&status=won&page=3&limit=20", "")
	if rec.Code != 200 {
		t.Fatalf("got %d", rec.Code)
	}
	want := ListFilter{Search: "asha", Status: "won", Limit: 20, Offset: 40}
	if store.filter != want {
		t.Errorf("got %+v, want %+v", store.filter, want)
	}

	send(store, "GET", "/api/leads?page=-1&limit=5000", "")
	if store.filter.Offset != 0 || store.filter.Limit != maxLimit {
		t.Errorf("page/limit not clamped: %+v", store.filter)
	}

	if rec := send(store, "GET", "/api/leads?status=maybe", ""); rec.Code != 400 {
		t.Errorf("unknown status: got %d", rec.Code)
	}
}

func TestServerErrorHidesDetails(t *testing.T) {
	store := &fakeStore{err: errors.New("password=hunter2")}
	rec := send(store, "GET", "/api/leads", "")
	if rec.Code != 500 || strings.Contains(rec.Body.String(), "hunter2") {
		t.Errorf("got %d: %s", rec.Code, rec.Body)
	}
}
