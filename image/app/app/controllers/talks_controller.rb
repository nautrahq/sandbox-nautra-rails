class TalksController < ApplicationController
  before_action :set_talk, only: %i[show edit update destroy]

  def index
    @talks = Talk.order(:id)
  end

  def show; end

  def new
    @talk = Talk.new
  end

  def edit; end

  def create
    @talk = Talk.new(talk_params)
    @talk.save ? redirect_to(@talk, notice: t("talks.added")) : render(:new, status: :unprocessable_content)
  end

  def update
    @talk.update(talk_params) ? redirect_to(@talk, notice: t("talks.changed"), status: :see_other) : render(:edit, status: :unprocessable_content)
  end

  def destroy
    @talk.destroy!
    redirect_to talks_path, notice: t("talks.deleted"), status: :see_other
  end

  private

  def set_talk
    @talk = Talk.find(params.expect(:id))
  end

  def talk_params
    params.expect(talk: %i[title speaker minutes])
  end
end
