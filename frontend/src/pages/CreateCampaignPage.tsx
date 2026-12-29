import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { EventBrief } from '../types';
import { useToast } from '../context/ToastContext';
import { EventBriefForm } from '../features/campaigns/EventBriefForm';

export function CreateCampaignPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (brief: EventBrief) => {
    setSubmitting(true);
    try {
      const created = await api.createCampaign(brief);
      const campaignId = created.campaign.id;
      await api.generateRecommendations(campaignId);
      showToast({
        type: 'success',
        title: 'Brief saved & recommendations ready',
        message: 'Review channel budgets and approve your plan to unlock asset generation.'
      });
      navigate(`/campaigns/${campaignId}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to create campaign',
        message: (err as Error).message
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create Campaign Brief</h1>
        <p className="mt-1 text-sm text-slate-500">
          Capture Connected University event details, target audience, registration goal, and USD paid budget.
        </p>
      </div>

      <div className="card p-6 sm:p-8">
        <EventBriefForm
          showPresets
          loading={submitting}
          submitLabel="Save Brief & Generate Recommendations"
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}
