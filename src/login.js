// Sends the applicant to the funder's own service. The login happens there; this app never sees it.
(function () {
  // Only what the official service itself says about logging in.
  const SERVICES = [
    [/^https:\/\/minansokan\.se\//, 'Min ansökan', true, 'You log in there with BankID or another e-ID, or with an email account.'],
    [/^https:\/\/etjanster\.almi\.se\//, 'Almi', true, 'You log in there with BankID.'],
    [/^https:\/\/minasidor\.app\.jordbruksverket\.se/, 'Jordbruksverket', true, 'You log in there with BankID or Freja eID. To act for a company you may first need to give yourself authority there.'],
    [/^https:\/\/www\.lansstyrelsen\.se\//, 'Länsstyrelsen', true, 'You log in there with BankID or another e-ID.'],
    [/^https:\/\/arbetsformedlingen\.se\//, 'Arbetsförmedlingen', true, 'You log in there with BankID or another e-ID.'],
    [/^https:\/\/are\.e-serve\.se\//, 'Åre kommun', false, 'You log in there with the association’s account.'],
    [/^https:\/\/www\.skatteverket\.se\//, 'Skatteverket', false, 'The page explains how to apply.'],
  ];
  // Nothing is offered for closed or future rounds.
  function service(entry, state) {
    const found = entry.apply && ['open', 'confirm'].includes(state) && SERVICES.find(([host]) => host.test(entry.apply));
    return found ? { url: entry.apply, name: found[1], label: found[2] ? 'Log in with BankID and apply' : 'Go to the application', note: found[3] } : null;
  }
  globalThis.Login = { service, SERVICES };
})();
