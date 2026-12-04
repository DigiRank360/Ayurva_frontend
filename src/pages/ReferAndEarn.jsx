import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, CircleHelp, ClipboardCheck, Info, Link2, UserRoundPlus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import useSeo from '@/hooks/useSeo';
import PageHero from '@/components/ui/PageHero';
import { useAuth } from '@/context/AuthContext';
import { getAffiliatePortalUrl, getMlmPortalUrl } from '@/lib/mlmPortal';
import {
    getAffiliatePackages,
    getAffiliateReferralPolicy,
    getAffiliateReferralVideo,
    recordAffiliateVideoProgress,
    startAffiliateVideo,
    trackAffiliateReferral,
} from '@/lib/api';
import referEarnHero from '@/assets/refer-earn-hero.png';
import referEarnImage from '@/assets/refer-earn.png';

const steps = [
    {
        icon: UserRoundPlus,
        title: 'Join & Register',
        description: 'Sign up as an Affiliate Partner through the AyuvaPro Affiliated Portal and complete the requested onboarding steps.',
    },
    {
        icon: Link2,
        title: 'Share Your Referral Link',
        description: 'After signing in, find your referral link in Marketing Tools and share product information responsibly.',
    },
    {
        icon: ClipboardCheck,
        title: 'Referral Review',
        description: 'Referral activity and any eligible rewards are handled only under published programme terms and applicable verification.',
    },
];

const programmeDetails = [
    {
        title: 'Eligibility & onboarding',
        description: 'Registration, identity checks and any eligibility requirements are subject to the current approved programme terms.',
    },
    {
        title: 'Referral tracking',
        description: 'Use the personal referral link made available in the member portal. Tracking and qualifying actions must follow the published rules.',
    },
    {
        title: 'Rewards & payments',
        description: 'Reward amounts, qualification rules, cancellations, limits, taxes and payment timing will be shared in the official terms when approved.',
    },
    {
        title: 'Responsible sharing',
        description: 'Share accurate product information. Do not make medical, guaranteed-results or unapproved income claims, or send spam.',
    },
];

const money = (value) => {
    const amount = Number(value?.$numberDecimal ?? value);
    if (!Number.isFinite(amount)) return 'Not configured';
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
    }).format(amount);
};

export default function ReferAndEarn() {
    useSeo({
        title: 'AyuvaPro Referral Programme | Eligibility & Terms',
        description: 'Review the AyuvaPro referral programme terms, eligibility requirements and reward rules before joining.',
        path: '/refer-and-earn',
    });
    const [searchParams] = useSearchParams();
    const { isAuthenticated } = useAuth();
    const affiliateReferral = searchParams.get('affiliate_ref') || '';
    const [referralPolicy, setReferralPolicy] = useState(null);
    const [referralConsent, setReferralConsent] = useState(false);
    const [referralSubmitting, setReferralSubmitting] = useState(false);
    const [referralMessage, setReferralMessage] = useState('');
    const [referralError, setReferralError] = useState('');
    const [referralTracked, setReferralTracked] = useState(false);
    const [referralVideo, setReferralVideo] = useState(null);
    const [videoLookupDone, setVideoLookupDone] = useState(false);
    const [videoSessionToken, setVideoSessionToken] = useState('');
    const [videoMessage, setVideoMessage] = useState('');
    const [videoError, setVideoError] = useState('');
    const [videoStarting, setVideoStarting] = useState(false);
    const requestedMilestones = useRef(new Set());
    const recordingProgress = useRef(false);
    const videoRef = useRef(null);
    const videoSessionRef = useRef('');
    const furthestTime = useRef(0);
    const progressRetry = useRef(null);
    const [affiliatePackages, setAffiliatePackages] = useState([]);
    const [packagesError, setPackagesError] = useState('');
    const registrationUrl = getMlmPortalUrl({
        register: true,
        referralCode: searchParams.get('ref') || '',
    });
    const loginUrl = getMlmPortalUrl();
    const affiliatePortalUrl = getAffiliatePortalUrl();

    useEffect(() => {
        let current = true;
        getAffiliatePackages()
            .then((packages) => { if (current) setAffiliatePackages(packages); })
            .catch((error) => {
                if (current) setPackagesError(error.response?.data?.message || 'Affiliate packages are currently unavailable.');
            });
        return () => { current = false; };
    }, []);

    useEffect(() => {
        setReferralPolicy(null);
        setReferralConsent(false);
        setReferralMessage('');
        setReferralError('');
        setReferralTracked(false);
        setReferralVideo(null);
        setVideoLookupDone(false);
        setVideoSessionToken('');
        videoSessionRef.current = '';
        furthestTime.current = 0;
        clearTimeout(progressRetry.current);
        setVideoMessage('');
        setVideoError('');
        requestedMilestones.current = new Set();
        if (!affiliateReferral) return undefined;
        let current = true;
        getAffiliateReferralPolicy()
            .then((policy) => { if (current) setReferralPolicy(policy); })
            .catch((error) => { if (current) setReferralError(error.response?.data?.message || 'Referral tracking is currently unavailable.'); });
        getAffiliateReferralVideo(affiliateReferral)
            .then((video) => { if (current) { setReferralVideo(video); setVideoLookupDone(true); } })
            .catch((error) => {
                if (current) { setVideoError(error.response?.data?.message || 'The shared video campaign is unavailable.'); setVideoLookupDone(true); }
            });
        return () => { current = false; clearTimeout(progressRetry.current); };
    }, [affiliateReferral]);

    useEffect(() => {
        if (!referralTracked || !referralVideo || !videoRef.current) return;
        videoRef.current.play().catch(() => {
            setVideoMessage('Tap play to start the video.');
        });
    }, [referralTracked, referralVideo]);

    const acceptReferralTracking = async (event) => {
        event?.preventDefault();
        setReferralSubmitting(true);
        setReferralError('');
        try {
            if (!referralPolicy?.enabled || !referralPolicy.referralConsentVersion) {
                throw new Error('Referral tracking is not currently enabled.');
            }
            const result = await trackAffiliateReferral(affiliateReferral, referralPolicy.referralConsentVersion);
            if (!result.tracked) {
                setReferralMessage(result.message || 'This referral could not be recorded.');
                setReferralConsent(false);
                return;
            }
            setReferralTracked(true);
            setReferralMessage(referralVideo ? 'Referral tracking is enabled.' : 'Your referral visit has been recorded. You can continue browsing AyurvaPro products below.');
        } catch (error) {
            setReferralError(error.response?.data?.message || error.message || 'Referral tracking could not be completed.');
            setReferralConsent(false);
        } finally {
            setReferralSubmitting(false);
        }
    };

    const startReferralVideo = async (event) => {
        if (videoSessionRef.current) return;
        const video = event.currentTarget;
        video.pause();
        if (videoStarting) return;
        setVideoStarting(true);
        setVideoError('');
        setVideoMessage('');
        try {
            const session = await startAffiliateVideo(affiliateReferral, referralPolicy.referralConsentVersion);
            videoSessionRef.current = session.sessionToken;
            setVideoSessionToken(session.sessionToken);
            requestedMilestones.current = new Set();
            setVideoMessage(session.rewardEligible
                ? 'Your video progress is being tracked.'
                : 'Your view is being tracked. Sign in with a verified mobile number before watching to qualify for a reward.');
            try {
                await video.play();
            } catch {
                setVideoMessage('Tap play to start watching. A verified mobile login is required for reward eligibility.');
            }
        } catch (error) {
            setVideoError(error.response?.data?.message || error.message || 'Could not start the video session.');
        } finally {
            setVideoStarting(false);
        }
    };

    const recordReferralVideoTime = async () => {
        const video = videoRef.current;
        if (!videoSessionRef.current || !video || !Number.isFinite(video.duration) || !video.duration || recordingProgress.current) return;
        const thresholds = [25, 50, 75].filter((percent) => percent < referralVideo.minimumCompletionPercent);
        const milestones = [
            ...thresholds.map((percent) => [`VIDEO_${percent}`, percent]),
            ['VIDEO_COMPLETE', referralVideo.minimumCompletionPercent],
        ];
        recordingProgress.current = true;
        try {
            for (const [milestone, percent] of milestones) {
                const watchedPercent = furthestTime.current / video.duration * 100;
                if (watchedPercent < percent || requestedMilestones.current.has(milestone)) continue;
                requestedMilestones.current.add(milestone);
                try {
                    const result = await recordAffiliateVideoProgress(videoSessionRef.current, milestone);
                    setVideoError('');
                    if (milestone === 'VIDEO_COMPLETE') {
                        if (result.qualified) {
                            const amount = result.rewardAmount != null ? ` for ${money(result.rewardAmount)}` : '';
                            setVideoMessage(result.status === 'APPROVED'
                                ? `Your view qualified${amount} and the reward has been approved.`
                                : `Your view qualified${amount}. It is pending admin review.`);
                        } else {
                            setVideoMessage(result.reason === 'CAMPAIGN_LIMIT_REACHED'
                                ? 'This campaign has reached its reward limit.'
                                : result.reason === 'PHONE_VERIFICATION_REQUIRED'
                                    ? 'Your view was recorded. Sign in with a verified mobile number before watching to qualify for a reward.'
                                : result.reason === 'DUPLICATE_VISITOR'
                                    ? 'This account has already received a reward for a recent video view.'
                                : result.reason === 'REWARD_REJECTED'
                                    ? 'This video reward was rejected during review.'
                                    : 'The video was recorded, but this view did not qualify for a reward.');
                        }
                    }
                } catch (error) {
                    requestedMilestones.current.delete(milestone);
                    const message = error.response?.data?.message || error.message || 'Video progress could not be recorded.';
                    if (message === 'Video progress does not meet the server-side timing requirement.') {
                        clearTimeout(progressRetry.current);
                        progressRetry.current = setTimeout(recordReferralVideoTime, 1500);
                    } else {
                        setVideoError(message);
                    }
                    return;
                }
            }
        } finally {
            recordingProgress.current = false;
        }
    };

    const handleVideoTime = () => {
        const video = videoRef.current;
        if (!video || video.seeking || video.paused || !videoSessionRef.current) return;
        furthestTime.current = Math.max(furthestTime.current, video.currentTime);
        recordReferralVideoTime();
    };

    return (
        <Layout>
            {affiliateReferral && (
                <section className="bg-[#f5f2eb] px-4 pt-28 sm:px-6 lg:px-8" aria-labelledby="affiliate-referral-consent-heading">
                    <div className="mx-auto max-w-4xl rounded-2xl border border-[#dce6dc] bg-white p-5 shadow-sm sm:p-7">
                        <div className="flex items-start gap-3">
                            <Link2 size={20} className="mt-1 shrink-0 text-[#315a4c]" aria-hidden="true" />
                            <div className="w-full">
                                <h2 id="affiliate-referral-consent-heading" className="text-lg font-bold text-[#173d3a]">{referralVideo ? referralVideo.name : 'Affiliate referral link'}</h2>
                                {referralMessage ? (
                                    <p className="mt-2 text-sm leading-6 text-[#426251]" role="status">{referralMessage}</p>
                                ) : referralPolicy?.enabled ? (
                                    <form className="mt-3 space-y-4" onSubmit={acceptReferralTracking}>
                                        <p className="text-sm leading-6 text-[#626d67]">
                                            If you agree, AyurvaPro will record this referral visit and use a time-limited attribution cookie to associate eligible activity with the referring partner. This does not change product prices or guarantee any reward.
                                        </p>
                                        <label className="flex items-start gap-2 text-sm leading-6 text-[#52645a]">
                                            <input className="mt-1 accent-[#315a4c]" type="checkbox" checked={referralConsent} disabled={!videoLookupDone || referralSubmitting} onChange={(event) => {
                                                setReferralConsent(event.target.checked);
                                                if (event.target.checked && referralVideo) acceptReferralTracking();
                                            }} />
                                            <span>I consent to referral tracking under policy version <strong>{referralPolicy.referralConsentVersion}</strong>{referralVideo ? ' and want to watch the video' : ''}. See our <Link to="/privacy-policy" className="font-semibold underline underline-offset-2">Privacy Policy</Link>.</span>
                                        </label>
                                        {referralVideo ? (
                                            <p className="text-sm text-[#52645a]">{referralSubmitting ? 'Starting video…' : 'Check the box to start the video. A verified mobile login is required for reward eligibility.'}</p>
                                        ) : (
                                            <button type="submit" disabled={!referralConsent || referralSubmitting || !videoLookupDone} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#315a4c] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#234638] disabled:cursor-not-allowed disabled:opacity-50">
                                                {referralSubmitting ? 'Recording consent…' : 'Accept and continue'} <ArrowRight size={15} aria-hidden="true" />
                                            </button>
                                        )}
                                        {referralVideo && !isAuthenticated && <Link to={{ pathname: '/refer-and-earn', search: `?${searchParams}` }} state={{ showLogin: true }} className="inline-block text-sm font-semibold text-[#315a4c] underline">Sign in with mobile before watching to qualify</Link>}
                                    </form>
                                ) : referralPolicy ? (
                                    <p className="mt-2 text-sm leading-6 text-[#626d67]" role="status">The affiliate referral programme is not currently enabled. No referral tracking has occurred.</p>
                                ) : (
                                    <p className="mt-2 text-sm leading-6 text-[#626d67]" role="status">Checking whether referral tracking is available…</p>
                                )}
                                {referralError && <p className="mt-3 text-sm text-red-700" role="alert">{referralError}</p>}
                                {!referralVideo && videoError && <p className="mt-3 text-sm text-red-700" role="alert">{videoError}</p>}
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {affiliateReferral && referralVideo && referralTracked && (
                <section className="bg-[#f5f2eb] px-4 py-6 sm:px-6 lg:px-8" aria-labelledby="affiliate-campaign-video-heading">
                    <div className="mx-auto max-w-4xl rounded-2xl border border-[#dce6dc] bg-white p-5 shadow-sm sm:p-7">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8b5a08]">Affiliate video campaign</p>
                        <h2 id="affiliate-campaign-video-heading" className="mt-2 text-2xl font-bold text-[#173d3a]">{referralVideo.name}</h2>
                        <video
                            ref={videoRef}
                            className="mt-5 aspect-video w-full rounded-xl bg-black"
                            controls
                            controlsList="noplaybackrate"
                            playsInline
                            preload="metadata"
                            poster={referralVideo.video.thumbnailUrl}
                            onPlay={startReferralVideo}
                            onTimeUpdate={handleVideoTime}
                            onSeeking={(event) => {
                                if (event.currentTarget.currentTime > furthestTime.current + 0.75) {
                                    event.currentTarget.currentTime = furthestTime.current;
                                }
                            }}
                            onRateChange={(event) => { if (event.currentTarget.playbackRate !== 1) event.currentTarget.playbackRate = 1; }}
                            onEnded={(event) => {
                                if (event.currentTarget.duration - furthestTime.current < 1) {
                                    furthestTime.current = event.currentTarget.duration;
                                }
                                if (recordingProgress.current) {
                                    clearTimeout(progressRetry.current);
                                    progressRetry.current = setTimeout(recordReferralVideoTime, 1500);
                                } else {
                                    recordReferralVideoTime();
                                }
                            }}
                            onError={() => setVideoError('The video could not be loaded. Please try again later.')}
                        >
                            <source src={referralVideo.video.secureUrl} />
                            Your browser does not support video playback.
                        </video>
                        <p className="mt-3 text-sm leading-6 text-gray-600">
                            Watch at least {referralVideo.minimumCompletionPercent}% without skipping. A phone-verified login is required before watching for reward eligibility; rewards are subject to campaign limits and admin review.
                        </p>
                        {videoStarting && <p className="mt-2 text-sm text-gray-600" role="status">Starting secure video session…</p>}
                        {videoMessage && <p className="mt-2 text-sm text-emerald-800" role="status">{videoMessage}</p>}
                        {videoError && <p className="mt-2 text-sm text-red-700" role="alert">{videoError}</p>}
                        {videoError && videoSessionToken && <button type="button" className="mt-2 text-sm font-semibold text-[#315a4c] underline" onClick={recordReferralVideoTime}>Retry recording progress</button>}
                    </div>
                </section>
            )}

            <PageHero
                title="Share AyuvaPro With Your Network"
                subtitle="Interested in referring AyuvaPro wellness products? Learn how the referral programme works, who can participate and which terms apply before joining. Programme rewards and eligibility are subject to approved terms."
                backgroundImage={referEarnHero}
                currentPage="Refer & Earn"
            >
                {registrationUrl && loginUrl ? (
                    <div className="flex flex-col justify-center gap-3 px-4 sm:flex-row sm:flex-wrap">
                        {affiliatePortalUrl && (
                            <a
                                href={affiliatePortalUrl}
                                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#f3d7aa]/80 px-6 py-3 text-sm font-bold text-[#f3d7aa] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3d7aa] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                            >
                                Affiliate Partner Sign In <ArrowRight size={16} aria-hidden="true" />
                            </a>
                        )}
                    </div>
                ) : (
                    <p role="status" className="mx-auto max-w-xl rounded-lg border border-white/30 bg-black/20 p-4 text-sm leading-6 text-white">
                        Member Portal access is being configured. Please contact AyuvaPro Support for registration assistance.
                    </p>
                )}
            </PageHero>

            <main className="bg-[#f5f2eb] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
                <div className="mx-auto max-w-7xl">
                    <section className="grid items-center gap-6 pb-4 pt-2 md:grid-cols-2 md:gap-10" aria-label="AyuvaPro wellness">
                        <img
                            src={referEarnImage}
                            alt="Fresh green botanical leaves"
                            className="h-64 w-full rounded-[24px] object-cover shadow-sm sm:h-80"
                            loading="lazy"
                        />
                        <div>
                            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8b5a08]">AyuvaPro Community</p>
                            <h2 className="mt-3 text-2xl font-bold text-[#123d32] sm:text-3xl">Share Wellness Information Responsibly</h2>
                            <p className="mt-3 text-sm leading-7 text-[#5d6964] sm:text-base">
                                Members share accurate product information with their network under clear programme terms, without medical or guaranteed-results claims.
                            </p>
                        </div>
                    </section>

                    <section className="py-8 sm:py-10" aria-labelledby="referral-steps-heading">
                        <div className="mx-auto max-w-3xl text-center">
                            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8b5a08]">Practitioner &amp; Advocate Ecosystem</p>
                            <h2 id="referral-steps-heading" className="mt-3 text-3xl font-bold text-[#123d32] sm:text-4xl">
                                How Referrals Work
                            </h2>
                        </div>
                        <div className="mt-8 grid gap-4 md:grid-cols-3">
                            {steps.map((step, index) => (
                                <article key={step.title} className="rounded-2xl border border-[#e5e0d6] bg-white p-5 shadow-[0_8px_24px_rgba(23,61,58,0.04)] sm:p-6">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e9efe8] text-[#315a4c]">
                                        <step.icon size={19} aria-hidden="true" />
                                    </div>
                                    <p className="mt-4 text-xs font-bold uppercase tracking-[0.12em] text-[#8b5a08]">Step {index + 1}</p>
                                    <h3 className="mt-1 text-base font-bold text-[#26333e]">{step.title}</h3>
                                    <p className="mt-2 text-sm leading-6 text-[#626d67]">{step.description}</p>
                                </article>
                            ))}
                        </div>
                        <div className="mt-6 flex gap-3 rounded-xl border border-[#e5dcc8] bg-[#fcfaf5] p-4 sm:p-5">
                            <Info size={19} className="mt-0.5 shrink-0 text-[#8b5a08]" aria-hidden="true" />
                            <p className="text-sm leading-6 text-[#626d67]">
                                <strong className="text-[#173d3a]">Programme notice:</strong> No earnings are guaranteed or stated here. Reward schedules and participation terms must be approved and published before referral rewards are promoted.
                            </p>
                        </div>
                    </section>

                    <section className="py-14 sm:py-16" aria-labelledby="programme-details-heading">
                        <div className="mx-auto max-w-3xl text-center">
                            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8b5a08]">Before you join</p>
                            <h2 id="programme-details-heading" className="mt-3 text-3xl font-bold text-[#123d32] sm:text-4xl">
                                Understand the Programme
                            </h2>
                            <p className="mt-4 text-sm leading-7 text-[#5d6964] sm:text-base">
                                Review the official programme documents and ask for clarification before participating. The portal supports registration and account access; rewards depend on approved programme rules.
                            </p>
                        </div>

                        <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {programmeDetails.map((detail) => (
                                <article key={detail.title} className="rounded-2xl border border-[#e5e0d6] bg-white p-5 shadow-[0_8px_24px_rgba(23,61,58,0.04)] sm:p-6">
                                    <CheckCircle2 size={20} className="text-[#39735b]" aria-hidden="true" />
                                    <h3 className="mt-4 text-base font-bold text-[#26333e]">{detail.title}</h3>
                                    <p className="mt-2 text-sm leading-6 text-[#626d67]">{detail.description}</p>
                                </article>
                            ))}
                        </div>
                    </section>

                    <section className="border-t border-[#e5e0d6] py-14 sm:py-16" aria-labelledby="affiliate-packages-heading">
                        <div className="mx-auto max-w-3xl text-center">
                            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8b5a08]">Configured by AyuvaPro</p>
                            <h2 id="affiliate-packages-heading" className="mt-3 text-3xl font-bold text-[#123d32] sm:text-4xl">
                                Affiliate Packages
                            </h2>
                            <p className="mt-4 text-sm leading-7 text-[#5d6964] sm:text-base">
                                Package prices, contents and programme settings below are fetched from the active package catalogue. Participation and rewards remain subject to current approved terms.
                            </p>
                        </div>
                        {packagesError ? (
                            <p className="mx-auto mt-8 max-w-3xl rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{packagesError}</p>
                        ) : affiliatePackages.length ? (
                            <div className="mx-auto mt-9 grid max-w-5xl gap-5 md:grid-cols-2">
                                {affiliatePackages.map((item) => (
                                    <article key={item._id} className="rounded-2xl border border-[#e5e0d6] bg-white p-6 shadow-[0_8px_24px_rgba(23,61,58,0.04)]">
                                        <div className="flex items-start justify-between gap-4">
                                            <div>
                                                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8b5a08]">{item.code} · Version {item.version}</p>
                                                <h3 className="mt-2 text-xl font-bold text-[#173d3a]">{item.name}</h3>
                                            </div>
                                            <span className="rounded-full bg-[#e9efe8] px-3 py-1 text-xs font-bold text-[#315a4c]">{item.durationMonths} months</span>
                                        </div>
                                        <div className="mt-5 grid grid-cols-2 gap-3">
                                            <div className="rounded-xl bg-[#f7f8f5] p-3"><span className="block text-xs text-[#68736d]">Current offer</span><strong className="mt-1 block text-lg text-[#173d3a]">{money(item.offerPrice)}</strong></div>
                                            <div className="rounded-xl bg-[#f7f8f5] p-3"><span className="block text-xs text-[#68736d]">Displayed MRP</span><strong className="mt-1 block text-lg text-[#173d3a]">{money(item.mrp)}</strong></div>
                                        </div>
                                        <dl className="mt-4 grid gap-2 text-sm text-[#626d67]">
                                            <div className="flex justify-between gap-3"><dt>Video reward setting</dt><dd className="text-right font-semibold">{money(item.videoReward)}</dd></div>
                                            <div className="flex justify-between gap-3"><dt>Daily referral cap</dt><dd className="font-semibold">{item.dailyReferralCap}</dd></div>
                                            <div className="flex justify-between gap-3"><dt>Reward window</dt><dd className="font-semibold">{item.rewardWindowDays} days</dd></div>
                                            <div className="flex justify-between gap-3"><dt>Doctor sessions</dt><dd className="font-semibold">{item.doctorSessionsPerMonth} per month</dd></div>
                                        </dl>
                                        <div className="mt-4 border-t border-[#e5e0d6] pt-4">
                                            <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#68736d]">Package contents</p>
                                            {item.items?.length ? (
                                                <ul className="mt-2 grid gap-1 text-sm text-[#26333e]">
                                                    {item.items.map((entry, index) => <li key={`${entry.product || entry.nameSnapshot}-${index}`}>{entry.nameSnapshot} × {entry.quantity}</li>)}
                                                </ul>
                                            ) : <p className="mt-2 text-sm text-[#68736d]">Contents are not configured.</p>}
                                        </div>
                                        {affiliatePortalUrl && <a href={affiliatePortalUrl} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#315a4c] underline underline-offset-4 hover:text-[#0d766c]">Continue in partner portal <ArrowRight size={15} aria-hidden="true" /></a>}
                                    </article>
                                ))}
                            </div>
                        ) : (
                            <p className="mx-auto mt-8 max-w-3xl rounded-xl border border-[#e5e0d6] bg-white p-5 text-center text-sm text-[#626d67]">
                                No active affiliate packages are currently published. Package details will appear here after an approved catalogue version is activated.
                            </p>
                        )}
                        <p className="mx-auto mt-5 max-w-3xl text-center text-xs leading-6 text-[#68736d]">
                            Displayed settings are not earnings promises. Referral qualification, commission calculations, taxes, refunds and support availability follow approved programme terms.
                        </p>
                    </section>

                    <section className="rounded-2xl border border-[#e5dcc8] bg-[#fcfaf5] p-6 sm:p-8" aria-labelledby="referral-help-heading">
                        <div className="flex items-start gap-3">
                            <CircleHelp size={21} className="mt-1 shrink-0 text-[#8b5a08]" aria-hidden="true" />
                            <div>
                                <h2 id="referral-help-heading" className="text-xl font-bold text-[#173d3a]">Need help before registering?</h2>
                                <p className="mt-2 text-sm leading-6 text-[#626d67]">
                                    Contact AyuvaPro Support for questions about the portal, registration or published programme terms.
                                </p>
                                <Link to="/contact" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#315a4c] underline underline-offset-4 hover:text-[#0d766c]">
                                    Contact Support <ArrowRight size={15} aria-hidden="true" />
                                </Link>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </Layout>
    );
}
