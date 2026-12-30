package main

import (
	"context"
	"errors"
	"os"
	"testing"
)

// These need a real Postgres. The leads table in TEST_DATABASE_URL gets truncated.
func testStore(t *testing.T) *Store {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	store, err := NewStore(t.Context(), url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(store.Close)
	if _, err := store.db.Exec(t.Context(), "TRUNCATE leads RESTART IDENTITY"); err != nil {
		t.Fatal(err)
	}
	return store
}

func addLead(t *testing.T, s *Store, name, email, phone, status string) Lead {
	t.Helper()
	l, err := s.Create(context.Background(), NewLead{name, email, phone, status})
	if err != nil {
		t.Fatal(err)
	}
	return l
}

func TestStoreCreateAndUpdate(t *testing.T) {
	s := testStore(t)
	lead := addLead(t, s, "Asha Rao", "asha@example.com", "+919876543210", "new")
	if lead.ID == 0 || lead.CreatedAt.IsZero() {
		t.Fatalf("id/created_at not filled: %+v", lead)
	}

	_, err := s.Create(t.Context(), NewLead{"Other", "ASHA@example.com", "9876543210", "new"})
	if !errors.Is(err, ErrDuplicateEmail) {
		t.Errorf("expected duplicate email error, got %v", err)
	}

	updated, err := s.UpdateStatus(t.Context(), lead.ID, "qualified")
	if err != nil || updated.Status != "qualified" {
		t.Errorf("update: %+v, %v", updated, err)
	}
	if _, err := s.UpdateStatus(t.Context(), 12345, "won"); !errors.Is(err, ErrNotFound) {
		t.Errorf("expected not found, got %v", err)
	}
}

func TestStoreSearch(t *testing.T) {
	s := testStore(t)
	addLead(t, s, "Asha Rao", "asha@example.com", "+919876543210", "new")
	addLead(t, s, "Vikram Shah", "vik_shah@acme.io", "02240001234", "won")
	addLead(t, s, "Meera Nair", "meera@acme.io", "9000011111", "new")

	tests := []struct {
		name   string
		filter ListFilter
		want   []string
	}{
		{"everything, newest first", ListFilter{}, []string{"Meera Nair", "Vikram Shah", "Asha Rao"}},
		{"name ignores case", ListFilter{Search: "ASHA"}, []string{"Asha Rao"}},
		{"email", ListFilter{Search: "acme.io"}, []string{"Meera Nair", "Vikram Shah"}},
		{"phone with spaces", ListFilter{Search: "98765 43210"}, []string{"Asha Rao"}},
		{"search and status", ListFilter{Search: "acme", Status: "won"}, []string{"Vikram Shah"}},
		{"status only", ListFilter{Status: "new"}, []string{"Meera Nair", "Asha Rao"}},
		{"underscore is literal", ListFilter{Search: "_"}, []string{"Vikram Shah"}},
		{"percent is literal", ListFilter{Search: "%"}, nil},
		{"only separators", ListFilter{Search: "-"}, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tt.filter.Limit = 10
			leads, total, err := s.List(t.Context(), tt.filter)
			if err != nil {
				t.Fatal(err)
			}
			if total != len(tt.want) || len(leads) != len(tt.want) {
				t.Fatalf("got %d leads (total %d), want %d", len(leads), total, len(tt.want))
			}
			for i, name := range tt.want {
				if leads[i].Name != name {
					t.Errorf("position %d: got %s, want %s", i, leads[i].Name, name)
				}
			}
		})
	}

	page2, total, err := s.List(t.Context(), ListFilter{Limit: 2, Offset: 2})
	if err != nil || total != 3 || len(page2) != 1 || page2[0].Name != "Asha Rao" {
		t.Errorf("page 2: %+v total=%d err=%v", page2, total, err)
	}
}
