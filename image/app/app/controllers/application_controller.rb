class ApplicationController < ActionController::Base
  around_action :speak

  private

  # The page around the application asks in the language chosen there.
  def speak(&)
    asked = request.headers["Accept-Language"].to_s[0, 2]
    I18n.with_locale(I18n.available_locales.map(&:to_s).include?(asked) ? asked : :en, &)
  end
end
