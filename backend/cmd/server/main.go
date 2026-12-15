package main

import (
    "flag"
    "log"
    "net/http"
)

func healthHandler(w http.ResponseWriter, r *http.Request) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(http.StatusOK)
    w.Write([]byte(`{"status": "ok"}`))
}

func tenantsHandler(w http.ResponseWriter, r *http.Request) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(http.StatusOK)
    w.Write([]byte(`{"tenants": []}`))
}

func tenantSlugHandler(w http.ResponseWriter, r *http.Request) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(http.StatusOK)
    w.Write([]byte(`{"tenant": "found"}`))
}

func main() {
    addr := flag.String("addr", ":8080", "address")
    data := flag.String("data", "../database/data", "data directory")
    schema := flag.String("schema", "../database/schema", "schema file")
    static := flag.String("static", "../docs", "static directory")
    flag.Parse()

    mux := http.NewServeMux()
    mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
        http.Redirect(w, r, "/demo/", http.StatusFound)
    })

    mux.HandleFunc("/api/health", healthHandler)
    mux.HandleFunc("/api/tenants", tenantsHandler)
    mux.HandleFunc("/api/tenants/{slug}", tenantSlugHandler)

    log.Printf("listening on %s, data=%s, schema=%s, static=%s", *addr, *data, *schema, *static)
    if err := http.ListenAndServe(*addr, mux); err != nil {
        log.Fatal(err)
    }
}
