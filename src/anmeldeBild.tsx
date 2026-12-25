/**
 * Bild für die Anmeldeseite: eine Pinnwand mit Wochenplan, Berichtsheft, Urlaubszettel, Glocke,
 * Karteikarte und einer Checkliste zur Prüfung – ohne Bezug auf einen bestimmten Beruf.
 * Rein dekorativ (aria-hidden); bei „Bewegung reduzieren“ steht alles still (CSS).
 * Feste Farben wie die Pflanzen im Game Vault: Das Bild steht immer auf der dunklen Fläche.
 */
export function AnmeldeBild() {
  return (
    <svg className="anmelde-bild" viewBox="0 0 400 300" aria-hidden="true" focusable="false">
      <rect
        x="10"
        y="10"
        width="380"
        height="262"
        rx="18"
        fill="#312e81"
        stroke="#4f46e5"
        strokeWidth="2"
      />
      <g fill="#3f3a9e">
        <circle cx="30" cy="30" r="2" />
        <circle cx="370" cy="30" r="2" />
        <circle cx="30" cy="252" r="2" />
        <circle cx="370" cy="252" r="2" />
      </g>

      <g transform="translate(-14 -6) rotate(-3 112 104)">
        <rect x="44" y="38" width="138" height="116" rx="8" fill="#f8fafc" />
        <rect x="44" y="38" width="138" height="22" rx="8" fill="#e0e7ff" />
        <text x="54" y="53" fontSize="10" fontWeight="700" fill="#312e81">
          KW 50
        </text>
        <g fontSize="8" fill="#64748b">
          <text x="56" y="74">
            Mo
          </text>
          <text x="81" y="74">
            Di
          </text>
          <text x="105" y="74">
            Mi
          </text>
          <text x="130" y="74">
            Do
          </text>
          <text x="155" y="74">
            Fr
          </text>
        </g>
        <rect x="52" y="80" width="22" height="64" rx="4" fill="#bfdbfe" />
        <rect x="77" y="80" width="22" height="64" rx="4" fill="#bfdbfe" />
        <rect x="102" y="80" width="22" height="64" rx="4" fill="#fde68a" />
        <rect x="127" y="80" width="22" height="64" rx="4" fill="#fde68a" />
        <rect x="152" y="80" width="22" height="40" rx="4" fill="#bfdbfe" />
        <rect x="152" y="124" width="22" height="20" rx="4" fill="#bbf7d0" />
        <circle cx="113" cy="42" r="5" fill="#f43f5e" />
      </g>

      <g transform="translate(-14 0) rotate(4 252 108)">
        <rect x="204" y="44" width="100" height="128" rx="6" fill="#fef9c3" />
        <rect x="204" y="44" width="12" height="128" rx="4" fill="#facc15" />
        <g stroke="#a16207" strokeWidth="2" strokeLinecap="round" opacity=".45">
          <path d="M226 72h62" />
          <path d="M226 86h54" />
          <path d="M226 100h60" />
          <path d="M226 114h44" />
        </g>
        <circle cx="270" cy="146" r="15" fill="none" stroke="#16a34a" strokeWidth="3" />
        <path
          d="M263 146l5 5 9-10"
          fill="none"
          stroke="#16a34a"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="254" cy="48" r="5" fill="#22c55e" />
      </g>

      <g className="anmelde-wiege anmelde-wiege2" style={{ transformOrigin: '340px 40px' }}>
        <path d="M310 42 h62 v56 l-10 8 h-52 z" fill="#fbcfe8" />
        <path d="M362 98 l10 0 l-10 8 z" fill="#f9a8d4" />
        <text x="318" y="62" fontSize="10" fontWeight="700" fill="#831843">
          Urlaub
        </text>
        <text x="318" y="76" fontSize="9" fill="#9d174d">
          genehmigt
        </text>
        <path
          d="M320 88l5 5 10-10"
          fill="none"
          stroke="#be185d"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="340" cy="40" r="4.5" fill="#6366f1" />
      </g>

      <g transform="rotate(-6 352 150)">
        <rect x="326" y="122" width="52" height="56" rx="6" fill="#e0f2fe" />
        <path d="M344 158 h18 l-3 -4 v-9 a6 6 0 0 0 -12 0 v9 z" fill="#0369a1" />
        <path d="M350 161 a3 3 0 0 0 6 0" fill="#0369a1" />
        <circle cx="364" cy="140" r="7" fill="#ef4444" />
        <text x="364" y="143.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#ffffff">
          2
        </text>
        <circle cx="352" cy="124" r="4" fill="#f43f5e" />
      </g>

      <g className="anmelde-wiege" style={{ transformOrigin: '104px 178px' }}>
        <rect x="40" y="178" width="132" height="78" rx="6" fill="#ffffff" />
        <rect x="40" y="178" width="132" height="18" rx="6" fill="#dbeafe" />
        <text x="48" y="191" fontSize="8" fontWeight="700" fill="#1e40af" letterSpacing=".08em">
          KARTEIKARTE
        </text>
        <text x="48" y="211" fontSize="11" fontWeight="700" fill="#0f172a">
          Wie lange dauert
        </text>
        <text x="48" y="224" fontSize="11" fontWeight="700" fill="#0f172a">
          die Probezeit?
        </text>
        <path d="M48 233 h96" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="4 3" />
        <text x="48" y="246" fontSize="8.5" fill="#64748b">
          Antippen zum Umdrehen
        </text>
        <circle cx="104" cy="178" r="4.5" fill="#f59e0b" />
      </g>

      <g transform="rotate(-2 262 222)">
        <rect x="194" y="184" width="150" height="80" rx="6" fill="#ffffff" />
        <rect x="194" y="184" width="150" height="18" rx="6" fill="#ede9fe" />
        <text x="202" y="197" fontSize="8" fontWeight="700" fill="#5b21b6" letterSpacing=".08em">
          PRÜFUNG
        </text>
        <rect x="202" y="210" width="10" height="10" rx="2" fill="#16a34a" />
        <path
          d="M204 215l2.5 2.5 4-5"
          fill="none"
          stroke="#fff"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x="218" y="219" fontSize="9.5" fill="#0f172a">
          Anmeldung
        </text>
        <rect x="202" y="226" width="10" height="10" rx="2" fill="#16a34a" />
        <path
          d="M204 231l2.5 2.5 4-5"
          fill="none"
          stroke="#fff"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x="218" y="235" fontSize="9.5" fill="#0f172a">
          Lernplan
        </text>
        <rect
          x="202.75"
          y="242.75"
          width="8.5"
          height="8.5"
          rx="2"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1.5"
        />
        <text x="218" y="251" fontSize="9.5" fill="#475569">
          Prüfungstag
        </text>
        <rect
          x="300"
          y="214"
          width="34"
          height="34"
          rx="17"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="5"
        />
        <path
          d="M317 214 a17 17 0 1 1 -14.7 25.5"
          fill="none"
          stroke="#7c3aed"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <text x="317" y="234.5" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a">
          2/3
        </text>
        <circle cx="269" cy="186" r="4.5" fill="#22c55e" />
      </g>
    </svg>
  );
}
