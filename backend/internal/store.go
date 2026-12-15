package store

import "fmt"

// Tenant stores the tenant metadata.
type Tenant struct {
    Slug string
    Name string
}

// Master holds the master tenant database configuration.
type Master struct {
    DBPath string
}

// Store manages tenant databases.
type Store struct {
    master *Master
    tenants map[string]Tenant
}

func NewStore(dataDir string) *Store {
    return &Store{
        master: &Master{DBPath: dataDir},
        tenants: make(map[string]Tenant),
    }
}

func (s *Store) ValidateSlug(slug string) error {
    if len(slug) < 3 || len(slug) > 40 {
        return fmt.Errorf("slug length %d out of range", len(slug))
    }
    if !matchOnlyUppercaseLetters(slug) {
        return fmt.Errorf("slug contains invalid characters")
    }
    return nil
}

func (s *Store) CreateTenant(t Tenant) error {
    if _, exists := s.tenants[t.Slug]; exists {
        return fmt.Errorf("duplicate slug")
    }
    s.tenants[t.Slug] = t
    return nil
}

func matchOnlyUppercaseLetters(s string) bool {
    for _, c := range s {
        if c < 'A' || c > 'Z' {
            return false
        }
    }
    return true
}