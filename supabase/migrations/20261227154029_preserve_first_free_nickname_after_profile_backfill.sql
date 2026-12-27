CREATE OR REPLACE FUNCTION public.charge_nickname_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  uid uuid := auth.uid();
  balance bigint;
BEGIN
  IF lower(coalesce(new.username,'')) = lower(coalesce(old.username,'')) THEN
    RETURN new;
  END IF;

  IF new.username IS NULL OR new.username !~ '^[a-z0-9_]{3,24}$' THEN
    RAISE EXCEPTION 'Nickname format is invalid';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE lower(p.username)=lower(new.username) AND p.id<>new.id
  ) THEN
    RAISE EXCEPTION 'Bu nickname band';
  END IF;

  IF old.username IS NULL
     OR old.username = ''
     OR old.username ~ '^learner_[0-9a-f]{12}$' THEN
    RETURN new;
  END IF;

  IF uid IS NOT NULL AND uid = new.id THEN
    INSERT INTO public.user_wallets(user_id)
    VALUES(uid) ON CONFLICT(user_id) DO NOTHING;

    SELECT dc_balance INTO balance
    FROM public.user_wallets
    WHERE user_id=uid FOR UPDATE;

    IF coalesce(balance,0) < 100 THEN
      RAISE EXCEPTION 'Nickname change costs 100 DC';
    END IF;

    UPDATE public.user_wallets
    SET dc_balance=dc_balance-100,updated_at=now()
    WHERE user_id=uid;

    INSERT INTO public.wallet_transactions(user_id,currency,amount,reason,reference_id)
    VALUES(uid,'DC',-100,'nickname_change',new.username);
  ELSIF uid IS NOT NULL THEN
    RAISE EXCEPTION 'You cannot change another user nickname';
  END IF;

  RETURN new;
END;
$function$;
