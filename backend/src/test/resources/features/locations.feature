Feature: Saved locations

  Scenario: An authenticated user saves a location
    Given a user is authenticated
    When the user saves Stillwater as a location
    Then Stillwater should appear in their saved locations