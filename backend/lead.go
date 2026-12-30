package main

import (
	"net/mail"
	"regexp"
	"slices"
	"strings"
	"time"
)

var statuses = []string{"new", "contacted", "qualified", "won", "lost"}

type Lead struct {
	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	Email     string    `json:"email"`
	Phone     string    `json:"phone"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"createdAt"`
}

type NewLead struct {
	Name   string `json:"name"`
	Email  string `json:"email"`
	Phone  string `json:"phone"`
	Status string `json:"status"`
}

var (
	phoneRe         = regexp.MustCompile(`^\+?[0-9]{7,15}$`)
	phoneSeparators = strings.NewReplacer(" ", "", "-", "", "(", "", ")", "", ".", "")
)

func validStatus(s string) bool {
	return slices.Contains(statuses, s)
}

func (l *NewLead) clean() {
	l.Name = strings.TrimSpace(l.Name)
	l.Email = strings.ToLower(strings.TrimSpace(l.Email))
	l.Phone = phoneSeparators.Replace(l.Phone)
	if l.Status == "" {
		l.Status = "new"
	}
}

// validate returns field name -> message so the form can show errors inline.
func (l NewLead) validate() map[string]string {
	errs := map[string]string{}

	if l.Name == "" {
		errs["name"] = "Name is required"
	} else if len(l.Name) > 200 {
		errs["name"] = "Name is too long"
	}

	// ParseAddress also accepts "Bob <bob@x.com>", we only want the bare address
	addr, err := mail.ParseAddress(l.Email)
	if err != nil || addr.Address != l.Email || len(l.Email) > 254 {
		errs["email"] = "Enter a valid email"
	}

	if !phoneRe.MatchString(l.Phone) {
		errs["phone"] = "Enter a valid phone number"
	}
	if !validStatus(l.Status) {
		errs["status"] = "Unknown status"
	}
	return errs
}
