import {getCurrentMarket} from "@/lib/market";
import {WishlistPage} from "@/components/product/wishlist-page";
export default async function Page(){return <WishlistPage market={await getCurrentMarket()}/>;}
