Feature: FEAT-000 Foundation

  @FEAT-000 @FAC-001
  Scenario: Backend health reports ok
    Given the backend is running
    When a client requests the health endpoint
    Then it receives a successful response reporting ok

  @FEAT-000 @FAC-002
  Scenario: Isolated development login shell and health are available
    Given both processes are running in isolated development
    When a reviewer opens the login route and requests health on that origin
    Then the login shell is visible and health reports ok
