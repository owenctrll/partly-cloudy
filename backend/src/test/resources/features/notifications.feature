Feature: Weather alert notifications

  Scenario: Prevent duplicate notifications
    Given a weather alert has already been sent to a device
    When the same alert is processed again
    Then a duplicate notification should not be sent