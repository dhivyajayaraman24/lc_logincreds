Feature: FEAT-002 Demo Home and Sign-Out

  @FEAT-002 @FAC-001
  Scenario: Owner and developer see the same sample home after sign-in
    Given the business owner has signed in with the displayed demo account
    And the developer has signed in with the displayed demo account
    When each reviewer opens the home page
    Then each reviewer sees the Sample data label
    And each reviewer sees the same three fictional sample orders
    And one of the visible fictional orders is pending

  @FEAT-002 @FAC-002
  Scenario: Unsigned invited reviewer is returned to login from home
    Given an invited reviewer has not signed in to the app
    When the reviewer opens the home page
    Then the reviewer is returned to the login page
    When the home data is requested for that reviewer
    Then the request reports unauthorized
    And no fictional orders are returned

  @FEAT-002 @FAC-003
  Scenario: Reviewer with stale app session loses home content
    Given an invited reviewer has a stale app session
    And the reviewer is viewing the home page
    When the home view requests its data
    Then the view clears the sample home content
    And the reviewer is returned to the login page

  @FEAT-002 @FAC-004
  Scenario: Reviewer signs out and signs in again without another host prompt
    Given an invited reviewer is signed in to the app and can see the sample home
    When the reviewer selects Sign out
    Then the reviewer returns to the login page
    And the Demo only account is displayed
    And a signed-out confirmation is shown
    When the reviewer signs in again with the displayed demo account
    Then the reviewer returns to the home page without another host check-in prompt

  @FEAT-002 @FAC-005
  Scenario: App sign-out affects only the current browser profile
    Given one invited reviewer is signed in to the app in the current browser
    And another invited reviewer is signed in to the app in a different browser
    When the current browser signs out of the app
    And the current browser opens the home page again
    Then the current browser is returned to the login page
    And no sample home content is shown in the current browser
    When the other browser opens the home page
    Then the other reviewer still sees the Sample data label
    And the other reviewer still sees the three fictional sample orders

  @FEAT-002 @FAC-006
  Scenario: Unavailable home data can be retried safely
    Given an invited reviewer is signed in to the app
    And the home data is unavailable
    When the reviewer opens the home page
    Then safe feedback is shown with Retry
    And no fictional orders are shown
    When the reviewer chooses Retry after the home data is available
    Then the Sample data label is shown
    And the three fictional sample orders are shown

  @FEAT-002 @FAC-006
  Scenario: Failed sign-out waits for explicit retry before success
    Given an invited reviewer is signed in to the app and can see the sample home
    And sign-out is unavailable
    When the reviewer selects Sign out
    Then the reviewer remains on the home page
    And a safe sign-out error is shown with retry available
    And no signed-out confirmation is shown
    When the reviewer selects Sign out again after sign-out is available
    Then the reviewer returns to the login page
    And a signed-out confirmation is shown

  @FEAT-002 @FAC-007
  Scenario: Repeated sign-out succeeds after the app session is already gone
    Given an invited reviewer has already lost the app session
    When sign-out is requested again
    Then sign-out succeeds without a response body
    And the app cookie is cleared
