import type { PoolClient } from "pg";

import { getDatabasePool } from "../../shared/database/postgres";
import type { QueryExecutor } from "../../shared/database/query-executor";
import { AppError } from "../../shared/errors/app-error";
import type {
  CustomerAddress,
  CustomerDashboard,
  CustomerOrderSummary,
  CustomerProfile
} from "./customer.types";

type CustomerProfileRow = {
  id: string;
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  phone: string;
  created_at: Date;
  updated_at: Date;
};

type CustomerAddressRow = {
  id: string;
  customer_profile_id: string;
  label: string;
  city: string;
  area: string;
  street_address: string;
  landmark: string | null;
  phone: string;
  delivery_instructions: string | null;
  is_default: boolean;
  created_at: Date;
  updated_at: Date;
};

type CustomerOrderSummaryRow = {
  id: string;
  order_number: string;
  restaurant_name: string;
  fulfillment_type: "DELIVERY" | "PICKUP";
  status: string;
  total_xaf: number;
  placed_at: Date;
};

type ProfileInput = {
  firstName: string;
  lastName: string;
  phone: string;
};

type AddressInput = {
  label: string;
  city: string;
  area: string;
  streetAddress: string;
  landmark: string | null;
  phone: string;
  deliveryInstructions: string | null;
  isDefault: boolean;
};

export async function getCustomerProfileByUserId(userId: string): Promise<CustomerProfile | null> {
  const result = await getDatabasePool().query<CustomerProfileRow>(
    `
      select
        cp.id,
        cp.user_id,
        u.email::text as email,
        cp.first_name,
        cp.last_name,
        cp.full_name,
        cp.phone,
        cp.created_at,
        cp.updated_at
      from customer_profiles cp
      join users u on u.id = cp.user_id
      where cp.user_id = $1
      limit 1
    `,
    [userId]
  );

  return result.rows[0] ? mapCustomerProfile(result.rows[0]) : null;
}

export async function upsertCustomerProfile(userId: string, input: ProfileInput): Promise<CustomerProfile> {
  const result = await getDatabasePool().query<CustomerProfileRow>(
    `
      with upserted_profile as (
        insert into customer_profiles (user_id, first_name, last_name, full_name, phone)
        values ($1, $2, $3, $4, $5)
        on conflict (user_id) do update
        set first_name = excluded.first_name,
            last_name = excluded.last_name,
            full_name = excluded.full_name,
            phone = excluded.phone,
            updated_at = now()
        returning id, user_id, first_name, last_name, full_name, phone, created_at, updated_at
      )
      select
        up.id,
        up.user_id,
        u.email::text as email,
        up.first_name,
        up.last_name,
        up.full_name,
        up.phone,
        up.created_at,
        up.updated_at
      from upserted_profile up
      join users u on u.id = up.user_id
    `,
    [userId, input.firstName, input.lastName, buildFullName(input.firstName, input.lastName), input.phone]
  );
  const profile = result.rows[0];

  if (!profile) {
    throw new AppError(500, "CUSTOMER_PROFILE_NOT_SAVED", "Customer profile could not be saved.");
  }

  return mapCustomerProfile(profile);
}

export async function getCustomerDashboard(userId: string): Promise<CustomerDashboard> {
  const profile = await getCustomerProfileByUserId(userId);

  if (!profile) {
    return {
      profile: null,
      defaultAddress: null,
      addressCount: 0,
      activeOrderCount: 0,
      recentOrders: []
    };
  }

  const [addressCountResult, defaultAddressResult, activeOrderCountResult, recentOrdersResult] = await Promise.all([
    getDatabasePool().query<{ count: string }>(
      `
        select count(*)::text as count
        from addresses
        where customer_profile_id = $1
      `,
      [profile.id]
    ),
    getDatabasePool().query<CustomerAddressRow>(
      `
        select *
        from addresses
        where customer_profile_id = $1
          and is_default = true
        order by updated_at desc
        limit 1
      `,
      [profile.id]
    ),
    getDatabasePool().query<{ count: string }>(
      `
        select count(*)::text as count
        from orders
        where customer_profile_id = $1
          and status not in ('DELIVERED', 'PICKED_UP', 'COMPLETED', 'REJECTED', 'CANCELLED')
      `,
      [profile.id]
    ),
    getDatabasePool().query<CustomerOrderSummaryRow>(
      `
        select
          o.id,
          o.order_number,
          r.name as restaurant_name,
          o.fulfillment_type,
          o.status,
          o.total_xaf,
          o.placed_at
        from orders o
        join restaurants r on r.id = o.restaurant_id
        where o.customer_profile_id = $1
        order by o.placed_at desc
        limit 5
      `,
      [profile.id]
    )
  ]);

  return {
    profile,
    defaultAddress: defaultAddressResult.rows[0] ? mapCustomerAddress(defaultAddressResult.rows[0]) : null,
    addressCount: Number(addressCountResult.rows[0]?.count ?? 0),
    activeOrderCount: Number(activeOrderCountResult.rows[0]?.count ?? 0),
    recentOrders: recentOrdersResult.rows.map(mapCustomerOrderSummary)
  };
}

export async function listCustomerAddresses(userId: string): Promise<CustomerAddress[]> {
  const profileId = await getRequiredCustomerProfileId(userId);
  const result = await getDatabasePool().query<CustomerAddressRow>(
    `
      select *
      from addresses
      where customer_profile_id = $1
      order by is_default desc, updated_at desc
    `,
    [profileId]
  );

  return result.rows.map(mapCustomerAddress);
}

export async function createCustomerAddress(userId: string, input: AddressInput): Promise<CustomerAddress> {
  const client = await getDatabasePool().connect();
  let completed = false;

  try {
    await client.query("begin");

    const profileId = await getRequiredCustomerProfileId(userId, client);
    const countResult = await client.query<{ count: string }>(
      `
        select count(*)::text as count
        from addresses
        where customer_profile_id = $1
      `,
      [profileId]
    );
    const shouldBeDefault = input.isDefault || Number(countResult.rows[0]?.count ?? 0) === 0;

    if (shouldBeDefault) {
      await clearDefaultAddress(client, profileId);
    }

    const result = await client.query<CustomerAddressRow>(
      `
        insert into addresses (
          customer_profile_id,
          label,
          city,
          area,
          street_address,
          landmark,
          phone,
          delivery_instructions,
          is_default
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        returning *
      `,
      [
        profileId,
        input.label,
        input.city,
        input.area,
        input.streetAddress,
        input.landmark,
        input.phone,
        input.deliveryInstructions,
        shouldBeDefault
      ]
    );
    const address = result.rows[0];

    if (!address) {
      throw new AppError(500, "CUSTOMER_ADDRESS_NOT_SAVED", "Customer address could not be saved.");
    }

    await client.query("commit");
    completed = true;

    return mapCustomerAddress(address);
  } catch (error) {
    if (!completed) {
      await client.query("rollback");
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function setDefaultCustomerAddress(userId: string, addressId: string): Promise<CustomerAddress> {
  const client = await getDatabasePool().connect();
  let completed = false;

  try {
    await client.query("begin");

    const profileId = await getRequiredCustomerProfileId(userId, client);
    const existingAddress = await client.query<{ id: string }>(
      `
        select id
        from addresses
        where id = $1
          and customer_profile_id = $2
        for update
      `,
      [addressId, profileId]
    );

    if (!existingAddress.rows[0]) {
      throw new AppError(404, "CUSTOMER_ADDRESS_NOT_FOUND", "Customer address was not found.");
    }

    await clearDefaultAddress(client, profileId);
    const result = await client.query<CustomerAddressRow>(
      `
        update addresses
        set is_default = true,
            updated_at = now()
        where id = $1
          and customer_profile_id = $2
        returning *
      `,
      [addressId, profileId]
    );
    const address = result.rows[0];

    if (!address) {
      throw new AppError(500, "CUSTOMER_ADDRESS_NOT_SAVED", "Customer address could not be saved.");
    }

    await client.query("commit");
    completed = true;

    return mapCustomerAddress(address);
  } catch (error) {
    if (!completed) {
      await client.query("rollback");
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function deleteCustomerAddress(userId: string, addressId: string): Promise<void> {
  const client = await getDatabasePool().connect();
  let completed = false;

  try {
    await client.query("begin");

    const profileId = await getRequiredCustomerProfileId(userId, client);
    const deletedResult = await client.query<{ is_default: boolean }>(
      `
        delete from addresses
        where id = $1
          and customer_profile_id = $2
        returning is_default
      `,
      [addressId, profileId]
    );
    const deletedAddress = deletedResult.rows[0];

    if (!deletedAddress) {
      throw new AppError(404, "CUSTOMER_ADDRESS_NOT_FOUND", "Customer address was not found.");
    }

    if (deletedAddress.is_default) {
      await client.query(
        `
          update addresses
          set is_default = true,
              updated_at = now()
          where id = (
            select id
            from addresses
            where customer_profile_id = $1
            order by updated_at desc
            limit 1
          )
        `,
        [profileId]
      );
    }

    await client.query("commit");
    completed = true;
  } catch (error) {
    if (!completed) {
      await client.query("rollback");
    }

    throw error;
  } finally {
    client.release();
  }
}

async function getRequiredCustomerProfileId(userId: string, executor: QueryExecutor = getDatabasePool()): Promise<string> {
  const result = await executor.query<{ id: string }>(
    `
      select id
      from customer_profiles
      where user_id = $1
      limit 1
    `,
    [userId]
  );
  const profile = result.rows[0];

  if (!profile) {
    throw new AppError(409, "CUSTOMER_PROFILE_REQUIRED", "Complete your customer profile before managing addresses.");
  }

  return profile.id;
}

async function clearDefaultAddress(client: PoolClient, profileId: string): Promise<void> {
  await client.query(
    `
      update addresses
      set is_default = false,
          updated_at = now()
      where customer_profile_id = $1
        and is_default = true
    `,
    [profileId]
  );
}

function mapCustomerProfile(row: CustomerProfileRow): CustomerProfile {
  return {
    id: row.id,
    userId: row.user_id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    fullName: row.full_name,
    phone: row.phone,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString()
  };
}

function buildFullName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

function mapCustomerAddress(row: CustomerAddressRow): CustomerAddress {
  return {
    id: row.id,
    customerProfileId: row.customer_profile_id,
    label: row.label,
    city: row.city,
    area: row.area,
    streetAddress: row.street_address,
    landmark: row.landmark,
    phone: row.phone,
    deliveryInstructions: row.delivery_instructions,
    isDefault: row.is_default,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString()
  };
}

function mapCustomerOrderSummary(row: CustomerOrderSummaryRow): CustomerOrderSummary {
  return {
    id: row.id,
    orderNumber: row.order_number,
    restaurantName: row.restaurant_name,
    fulfillmentType: row.fulfillment_type,
    status: row.status,
    totalXaf: row.total_xaf,
    placedAt: row.placed_at.toISOString()
  };
}
