require_relative "config/environment"
# The path of the application in the page around it.
map(ENV.fetch("RAILS_RELATIVE_URL_ROOT")) { run Rails.application }
Rails.application.load_server
