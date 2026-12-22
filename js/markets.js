/* Générateur de facture — marchés africains : pays, devise, TVA, identifiants fiscaux, Mobile Money.
   Les taux de TVA et les libellés sont indicatifs : chaque entreprise vérifie auprès de son administration fiscale. */
{
  const NF = window.NF;

  // Formes juridiques : droit OHADA (Afrique de l'Ouest et centrale) ou droit du Maghreb
  const FORMS_OHADA = ['', 'Entreprise individuelle', 'Entreprenant', 'SARL', 'SARLU', 'SA', 'SAS', 'SASU', 'SNC', 'SCOOPS (coopérative)', 'GIE', 'Association', 'ONG', 'Autre'];
  const FORMS_MAGHREB = ['', 'Personne physique / auto-entrepreneur', 'SARL', 'SARL AU', 'SA', 'SAS', 'SNC', 'Coopérative', 'Association', 'Autre'];
  const REGIMES_OHADA = ['', "Réel normal d'imposition", "Réel simplifié d'imposition", "Régime de l'entreprenant", 'Impôt synthétique / micro-entreprise', 'Association / ONG', 'Autre'];
  const REGIMES_MAGHREB = ['', 'Régime du bénéfice réel', 'Régime simplifié', 'Auto-entrepreneur / forfaitaire', 'Association', 'Autre'];

  // code: [nom, devise, TVA normale, TVA réduite, fuseau, indicatif, exemple de téléphone, capitale, NIF court, NIF long, exemple NIF, registre, exemple registre, Mobile Money, zone]
  const M = (name, cur, vat, reduced, tz, dial, tel, city, tax, taxLong, taxEx, reg, regEx, money, zone = 'ohada') =>
    ({ name, cur, vat, reduced, tz, dial, tel, city, tax, taxLong, taxEx, reg, regEx, money, zone });

  NF.MARKETS = {
    CI: M("Côte d'Ivoire", 'XOF', 18, 9, 'Africa/Abidjan', '+225', '+225 07 00 00 00 00', 'Abidjan', 'NCC', 'numéro de compte contribuable', '1234567 A', 'RCCM', 'CI-ABJ-2024-B-12345', ['Orange Money', 'MTN MoMo', 'Moov Money', 'Wave']),
    SN: M('Sénégal', 'XOF', 18, 10, 'Africa/Dakar', '+221', '+221 77 000 00 00', 'Dakar', 'NINEA', "numéro d'identification national des entreprises", '001234567 2G3', 'RCCM', 'SN-DKR-2024-B-1234', ['Wave', 'Orange Money', 'Free Money']),
    ML: M('Mali', 'XOF', 18, null, 'Africa/Bamako', '+223', '+223 70 00 00 00', 'Bamako', 'NIF', "numéro d'identification fiscale", '084012345 N', 'RCCM', 'ML-BKO-2024-B-1234', ['Orange Money', 'Moov Money', 'Wave']),
    BF: M('Burkina Faso', 'XOF', 18, null, 'Africa/Ouagadougou', '+226', '+226 70 00 00 00', 'Ouagadougou', 'IFU', 'identifiant financier unique', '00123456 A', 'RCCM', 'BF-OUA-01-2024-B12-00123', ['Orange Money', 'Moov Money', 'Wave']),
    BJ: M('Bénin', 'XOF', 18, null, 'Africa/Porto-Novo', '+229', '+229 01 97 00 00 00', 'Cotonou', 'IFU', 'identifiant fiscal unique', '3201234567890', 'RCCM', 'RB/COT/24 B 1234', ['MTN MoMo', 'Moov Money']),
    TG: M('Togo', 'XOF', 18, null, 'Africa/Lome', '+228', '+228 90 00 00 00', 'Lomé', 'NIF', "numéro d'identification fiscale", '1000123456', 'RCCM', 'TG-LFW-2024-B-1234', ['Flooz', 'T-Money']),
    NE: M('Niger', 'XOF', 19, null, 'Africa/Niamey', '+227', '+227 90 00 00 00', 'Niamey', 'NIF', "numéro d'identification fiscale", '12345/P', 'RCCM', 'NE-NIM-2024-B-1234', ['Orange Money', 'Airtel Money', 'Moov Money']),
    GW: M('Guinée-Bissau', 'XOF', 15, null, 'Africa/Bissau', '+245', '+245 955 00 00 00', 'Bissau', 'NIF', "numéro d'identification fiscale", '500123456', 'RCCM', 'GW-BSS-2024-B-123', ['Orange Money', 'MTN MoMo']),
    CM: M('Cameroun', 'XAF', 19.25, null, 'Africa/Douala', '+237', '+237 6 70 00 00 00', 'Douala', 'NIU', "numéro d'identifiant unique", 'M012345678901A', 'RCCM', 'RC/DLA/2024/B/1234', ['Orange Money', 'MTN MoMo']),
    GA: M('Gabon', 'XAF', 18, null, 'Africa/Libreville', '+241', '+241 06 00 00 00', 'Libreville', 'NIF', "numéro d'identification fiscale", '123456 A', 'RCCM', 'GA-LBV-01-2024-B12-00123', ['Airtel Money', 'Moov Money']),
    CG: M('Congo (Brazzaville)', 'XAF', 18, null, 'Africa/Brazzaville', '+242', '+242 06 000 00 00', 'Brazzaville', 'NIU', "numéro d'identifiant unique", 'M24000000000000A', 'RCCM', 'CG-BZV-01-2024-B12-00123', ['Airtel Money', 'MTN MoMo']),
    TD: M('Tchad', 'XAF', 18, null, 'Africa/Ndjamena', '+235', '+235 60 00 00 00', "N'Djamena", 'NIF', "numéro d'identification fiscale", '1234567-A', 'RCCM', 'TD-NDJ-2024-B-1234', ['Airtel Money', 'Moov Money']),
    CF: M('Centrafrique', 'XAF', 19, null, 'Africa/Bangui', '+236', '+236 70 00 00 00', 'Bangui', 'NIF', "numéro d'identification fiscale", '123456789', 'RCCM', 'CF-BGF-2024-B-1234', ['Orange Money', 'Moov Money']),
    GQ: M('Guinée équatoriale', 'XAF', 15, null, 'Africa/Malabo', '+240', '+240 222 00 00 00', 'Malabo', 'NIF', "numéro d'identification fiscale", '123456789', 'RCCM', 'GQ-SSG-2024-B-123', ['Mobile Money']),
    GN: M('Guinée', 'GNF', 18, null, 'Africa/Conakry', '+224', '+224 620 00 00 00', 'Conakry', 'NIF', "numéro d'identification fiscale", '123456789', 'RCCM', 'GN.TCC.2024.B.12345', ['Orange Money', 'MTN MoMo']),
    CD: M('RD Congo', 'CDF', 16, null, 'Africa/Kinshasa', '+243', '+243 81 000 00 00', 'Kinshasa', 'NIF', "numéro d'impôt", 'A1234567B', 'RCCM', 'CD/KNG/RCCM/24-B-12345', ['M-Pesa', 'Orange Money', 'Airtel Money']),
    MR: M('Mauritanie', 'MRU', 16, null, 'Africa/Nouakchott', '+222', '+222 22 00 00 00', 'Nouakchott', 'NIF', "numéro d'identification fiscale", '12345678', 'RC', '12345/NKTT', ['Bankily', 'Masrvi', 'Sedad'], 'maghreb'),
    MA: M('Maroc', 'MAD', 20, 10, 'Africa/Casablanca', '+212', '+212 6 00 00 00 00', 'Casablanca', 'ICE', "identifiant commun de l'entreprise", '001234567000089', 'RC', '123456', ['Paiement mobile'], 'maghreb'),
    TN: M('Tunisie', 'TND', 19, 7, 'Africa/Tunis', '+216', '+216 20 000 000', 'Tunis', 'MF', 'matricule fiscal', '1234567/A/M/000', 'RNE', 'B1234562024', ['Paiement mobile'], 'maghreb'),
    DZ: M('Algérie', 'DZD', 19, 9, 'Africa/Algiers', '+213', '+213 5 50 00 00 00', 'Alger', 'NIF', "numéro d'identification fiscale", '099912345678901', 'RC', '16/00-1234567 B 24', ['BaridiMob'], 'maghreb'),
    MG: M('Madagascar', 'MGA', 20, null, 'Indian/Antananarivo', '+261', '+261 34 00 000 00', 'Antananarivo', 'NIF', "numéro d'identification fiscale", '1234567890', 'RCS', '2024 B 00123', ['Mvola', 'Orange Money', 'Airtel Money'], 'maghreb'),
  };
  NF.DEFAULT_MARKET = 'CI';

  NF.market = code => NF.MARKETS[code || NF.state?.settings?.market || NF.DEFAULT_MARKET] || NF.MARKETS[NF.DEFAULT_MARKET];
  NF.marketCode = () => NF.MARKETS[NF.state?.settings?.market] ? NF.state.settings.market : NF.DEFAULT_MARKET;
  NF.marketList = () => Object.entries(NF.MARKETS).map(([k, m]) => [k, m.name]).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  NF.countryNames = () => [...NF.marketList().map(x => x[1]), 'France', 'Chine'];

  // Libellés des identifiants fiscaux du pays de l'entreprise
  NF.taxShort = () => NF.market().tax;
  NF.taxLabel = () => { const m = NF.market(); return m.tax + ' (' + m.taxLong + ')'; };
  NF.regShort = () => NF.market().reg;
  NF.forms = () => NF.market().zone === 'maghreb' ? FORMS_MAGHREB : FORMS_OHADA;
  NF.regimes = () => NF.market().zone === 'maghreb' ? REGIMES_MAGHREB : REGIMES_OHADA;

  // Modes de règlement : ceux du pays d'abord (Mobile Money), puis les modes courants
  const COMMON = ['Espèces', 'Virement bancaire', 'Chèque', 'Carte bancaire'];
  NF.methodsFor = code => { const m = NF.market(code); return [COMMON[0], ...m.money, ...COMMON.slice(1), 'Autre']; };
  // Tous les modes connus sur le continent : pour relire d'anciens documents d'un autre pays
  NF.allMethods = () => [...new Set(Object.values(NF.MARKETS).flatMap(m => m.money))];
  // Liste pour un menu : celle du pays + la valeur déjà enregistrée si elle est d'un autre pays
  NF.methodOptions = current => { const l = NF.methodsFor(); return current && !l.includes(current) ? [...l.slice(0, -1), current, 'Autre'] : l; };
  Object.defineProperty(NF, 'METHODS', { get: () => NF.methodsFor(), configurable: true });

  // Taux de TVA proposés
  NF.vatOptions = code => {
    const m = NF.market(code), o = [[String(m.vat), 'Taux normal (' + NF.num(m.vat, Number.isInteger(m.vat) ? 0 : 2) + ' %)']];
    if (m.reduced != null) o.push([String(m.reduced), 'Taux réduit (' + m.reduced + ' %)']);
    o.push(['0', 'Exonéré (0 %)'], ['custom', 'Autre taux…']);
    return o;
  };
  NF.vatIsListed = (rate, code) => NF.vatOptions(code).some(([k]) => k !== 'custom' && +k === +rate);

  // Fuseaux horaires proposés : ceux des pays pris en charge, avec le décalage calculé par le navigateur
  NF.zones = () => {
    const seen = new Map();
    Object.values(NF.MARKETS).forEach(m => { if (!seen.has(m.tz)) seen.set(m.tz, m.city); });
    const off = tz => { try { return new Intl.DateTimeFormat('fr', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value.replace('UTC', 'GMT') || ''; } catch (e) { return ''; } };
    return [...seen].map(([tz, city]) => [tz, '(' + (off(tz) || 'GMT') + ') ' + city]).sort((a, b) => a[1].localeCompare(b[1]));
  };

  // Réglages de départ d'un pays (devise, TVA, fuseau, pays de l'entreprise)
  NF.marketDefaults = code => {
    const m = NF.market(code);
    return { currency: m.cur, vatDefault: m.vat, timezone: m.tz, country: m.name, city: m.city };
  };
}
