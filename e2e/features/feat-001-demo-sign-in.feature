Feature: FEAT-001 Demo Sign-In

  @FEAT-001 @FAC-001
  Scenario: Invited reviewer sees the runtime demo account values
    Given an invited reviewer opens the login page
    When the shared demo account finishes loading
    Then the Demo only email and password are displayed exactly as provided by the runtime account

  @FEAT-001 @FAC-002
  Scenario: Demo account filling stays on the login page
    Given an invited reviewer is on the login page with the demo account available
    When the reviewer chooses Use demo account
    Then the email and password fields are filled with the demo account values
    And a confirmation says the credentials were filled
    And the reviewer remains on the login page without signing in

  @FEAT-001 @FAC-003
  Scenario: Manual demo credentials sign in successfully
    Given an invited reviewer is on the login page with the demo account visible
    When the reviewer types the displayed demo email and password
    And the reviewer selects Sign in
    Then sign-in succeeds
    And the browser navigates to the home destination

  @FEAT-001 @FAC-003
  Scenario: Filled demo credentials sign in successfully
    Given an invited reviewer is on the login page with the demo account available
    When the reviewer chooses Use demo account
    And the reviewer selects Sign in
    Then sign-in succeeds
    And the browser navigates to the home destination

  @FEAT-001 @FAC-004
  Scenario: Wrong email can recover with the demo account on the same page
    Given an invited reviewer is on the login page with the demo password entered
    When the reviewer changes the email to another valid email address
    And the reviewer selects Sign in
    Then sign-in is rejected with a short credential error
    And the reviewer remains on the login page
    When the reviewer chooses Use demo account
    And the reviewer selects Sign in again
    Then sign-in succeeds
    And the browser navigates to the home destination

  @FEAT-001 @FAC-004
  Scenario: Wrong password can recover with the demo account on the same page
    Given an invited reviewer is on the login page with the demo email entered
    When the reviewer changes the password to a different value
    And the reviewer selects Sign in
    Then sign-in is rejected with a short credential error
    And the reviewer remains on the login page
    When the reviewer chooses Use demo account
    And the reviewer selects Sign in again
    Then sign-in succeeds
    And the browser navigates to the home destination

  @FEAT-001 @FAC-005
  Scenario: Empty email and password are explained without signing in
    Given an invited reviewer is on the login page
    When the reviewer leaves both credential fields empty
    And the reviewer selects Sign in
    Then the form asks for both email and password
    And no sign-in request is sent

  @FEAT-001 @FAC-005
  Scenario: Missing email is explained without signing in
    Given an invited reviewer is on the login page
    When the reviewer enters only a password
    And the reviewer selects Sign in
    Then the form asks for an email
    And no sign-in request is sent

  @FEAT-001 @FAC-005
  Scenario: Missing password is explained without signing in
    Given an invited reviewer is on the login page
    When the reviewer enters only an email address
    And the reviewer selects Sign in
    Then the form asks for a password
    And no sign-in request is sent

  @FEAT-001 @FAC-005
  Scenario: Malformed email is explained without signing in
    Given an invited reviewer is on the login page
    When the reviewer enters an email address that is not valid
    And the reviewer enters a password
    And the reviewer selects Sign in
    Then the form asks for a valid email address
    And no sign-in request is sent

  @FEAT-001 @FAC-006
  Scenario: Unavailable demo account can be loaded again
    Given an invited reviewer opens the login page while the demo account is unavailable
    Then a safe loading error is shown with Retry
    When the reviewer chooses Retry after the account becomes available
    Then the Demo only email and password are displayed exactly as provided by the runtime account

  @FEAT-001 @FAC-006
  Scenario: Failed sign-in can be explicitly submitted again
    Given an invited reviewer is on the login page with valid demo credentials entered
    When the sign-in service is unavailable
    And the reviewer selects Sign in
    Then a safe sign-in error is shown
    When the reviewer selects Sign in again after the service becomes available
    Then sign-in succeeds
    And the browser navigates to the home destination
