package main

import (
	"context"
	_ "embed"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed schema.sql
var schema string

var (
	ErrNotFound       = errors.New("lead not found")
	ErrDuplicateEmail = errors.New("email already exists")
)

const leadColumns = "id, name, email, phone, status, created_at"

type ListFilter struct {
	Search string
	Status string
	Limit  int
	Offset int
}

type Store struct {
	db *pgxpool.Pool
}

func NewStore(ctx context.Context, url string) (*Store, error) {
	db, err := pgxpool.New(ctx, url)
	if err != nil {
		return nil, err
	}
	if _, err := db.Exec(ctx, schema); err != nil {
		db.Close()
		return nil, fmt.Errorf("apply schema: %w", err)
	}
	return &Store{db: db}, nil
}

func (s *Store) Close() {
	s.db.Close()
}

func (s *Store) Ping(ctx context.Context) error {
	return s.db.Ping(ctx)
}

func (s *Store) Create(ctx context.Context, in NewLead) (Lead, error) {
	rows, _ := s.db.Query(ctx,
		`INSERT INTO leads (name, email, phone, status)
		 VALUES ($1, $2, $3, $4)
		 RETURNING `+leadColumns,
		in.Name, in.Email, in.Phone, in.Status)

	lead, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Lead])
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" { // unique_violation
		return Lead{}, ErrDuplicateEmail
	}
	return lead, err
}

func (s *Store) UpdateStatus(ctx context.Context, id int64, status string) (Lead, error) {
	rows, _ := s.db.Query(ctx,
		`UPDATE leads SET status = $2 WHERE id = $1 RETURNING `+leadColumns, id, status)

	lead, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Lead])
	if errors.Is(err, pgx.ErrNoRows) {
		return Lead{}, ErrNotFound
	}
	return lead, err
}

// List returns one page of leads and the total number that match the filter.
func (s *Store) List(ctx context.Context, f ListFilter) ([]Lead, int, error) {
	where := "TRUE"
	args := []any{}

	if f.Search != "" {
		args = append(args, likePattern(f.Search), likePattern(phoneSearch(f.Search)))
		where += " AND (name ILIKE $1 OR email ILIKE $1 OR phone LIKE $2)"
	}
	if f.Status != "" {
		args = append(args, f.Status)
		where += fmt.Sprintf(" AND status = $%d", len(args))
	}

	var total int
	err := s.db.QueryRow(ctx, "SELECT count(*) FROM leads WHERE "+where, args...).Scan(&total)
	if err != nil {
		return nil, 0, err
	}

	args = append(args, f.Limit, f.Offset)
	query := fmt.Sprintf(
		"SELECT %s FROM leads WHERE %s ORDER BY created_at DESC, id DESC LIMIT $%d OFFSET $%d",
		leadColumns, where, len(args)-1, len(args))

	rows, _ := s.db.Query(ctx, query, args...)
	leads, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Lead])
	return leads, total, err
}

func likePattern(s string) string {
	return "%" + strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(s) + "%"
}

// Phones are saved without separators, so "98765 43210" has to be stripped too.
// If nothing is left after that, fall back to the raw text instead of matching everything.
func phoneSearch(q string) string {
	if p := phoneSeparators.Replace(q); p != "" {
		return p
	}
	return q
}
